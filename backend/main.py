
import os
import uuid
from datetime import datetime, timedelta
from typing import Optional, Literal

from dotenv import load_dotenv
from fastapi import (
    FastAPI,
    Depends,
    HTTPException,
    UploadFile,
    File,
    Form,
)
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field, EmailStr
from sqlalchemy.orm import Session
from sqlalchemy import inspect, text, func
from jose import jwt, JWTError
from passlib.context import CryptContext

from database import Base, engine, get_db
from models import (
    User,
    Product,
    Order,
    OrderItem,
    OrderRequest,
    Review,
)
from schemas import (
    RegisterInput,
    LoginInput,
    OrderInput,
    CancelOrderInput,
    OrderRequestInput,
    OrderRequestStatusInput,
)
from email_preview import generate_order_email


# ==================================================
# CONFIGURATION
# ==================================================

load_dotenv()

Base.metadata.create_all(bind=engine)


def migrate_user_token_version_column():
    """Add token_version safely to existing users tables."""
    inspector = inspect(engine)

    if "users" not in inspector.get_table_names():
        return

    existing_columns = {
        column["name"]
        for column in inspector.get_columns("users")
    }

    if "token_version" not in existing_columns:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "ALTER TABLE users "
                    "ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0"
                )
            )


migrate_user_token_version_column()

app = FastAPI(
    title="Fashion Hub API",
    version="7.1.0",
    description=(
        "Fashion Hub local demo API with customer product reviews "
        "and customer review photo uploads. "
        "Online checkout is a WhatsApp enquiry flow; "
        "this API does not process or verify real payments."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")

SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-change-this-secret")
ALGORITHM = "HS256"
ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "").strip().lower()

security = HTTPBearer()


# ==================================================
# DATABASE MIGRATIONS
# ==================================================

def migrate_order_columns():
    inspector = inspect(engine)

    if "orders" not in inspector.get_table_names():
        return

    existing_columns = {
        column["name"]
        for column in inspector.get_columns("orders")
    }

    migrations = {
        "payment_method": (
            "ALTER TABLE orders ADD COLUMN payment_method "
            "VARCHAR(30) NOT NULL DEFAULT 'COD'"
        ),
        "payment_status": (
            "ALTER TABLE orders ADD COLUMN payment_status "
            "VARCHAR(40) NOT NULL DEFAULT 'Pending'"
        ),
        "payment_id": (
            "ALTER TABLE orders ADD COLUMN payment_id VARCHAR(255)"
        ),
        "cancellation_reason": (
            "ALTER TABLE orders ADD COLUMN cancellation_reason TEXT"
        ),
    }

    with engine.begin() as connection:
        for column_name, sql_query in migrations.items():
            if column_name not in existing_columns:
                connection.execute(text(sql_query))


def migrate_order_item_columns():
    inspector = inspect(engine)

    if "order_items" not in inspector.get_table_names():
        return

    existing_columns = {
        column["name"]
        for column in inspector.get_columns("order_items")
    }

    if "size" not in existing_columns:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "ALTER TABLE order_items "
                    "ADD COLUMN size VARCHAR(20) NOT NULL DEFAULT 'M'"
                )
            )


def migrate_product_type_column():
    inspector = inspect(engine)

    if "products" not in inspector.get_table_names():
        return

    existing_columns = {
        column["name"]
        for column in inspector.get_columns("products")
    }

    if "type" not in existing_columns:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "ALTER TABLE products "
                    "ADD COLUMN type VARCHAR(60) "
                    "NOT NULL DEFAULT 'Essentials'"
                )
            )


def migrate_review_image_column():
    inspector = inspect(engine)

    if "reviews" not in inspector.get_table_names():
        return

    existing_columns = {
        column["name"]
        for column in inspector.get_columns("reviews")
    }

    if "image_url" not in existing_columns:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "ALTER TABLE reviews "
                    "ADD COLUMN image_url VARCHAR(500)"
                )
            )


migrate_order_columns()
migrate_order_item_columns()
migrate_product_type_column()
migrate_review_image_column()


# ==================================================
# IMAGE STORAGE
# ==================================================

UPLOAD_DIR = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "uploads"
)

os.makedirs(UPLOAD_DIR, exist_ok=True)

MAX_IMAGE_SIZE = 5 * 1024 * 1024

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}


def get_image_extension(image_data: bytes) -> Optional[str]:
    """
    Check the actual image file signature.
    Do not trust only the browser-provided MIME type.
    """

    if image_data.startswith(b"\xff\xd8\xff"):
        return ".jpg"

    if image_data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"

    if (
        len(image_data) >= 12
        and image_data[:4] == b"RIFF"
        and image_data[8:12] == b"WEBP"
    ):
        return ".webp"

    return None


async def save_review_image(
    image: Optional[UploadFile],
) -> Optional[str]:

    if image is None:
        return None

    try:
        if image.content_type not in ALLOWED_IMAGE_TYPES:
            raise HTTPException(
                status_code=400,
                detail="Only JPG, PNG and WEBP images are allowed."
            )

        image_data = await image.read(MAX_IMAGE_SIZE + 1)

        if not image_data:
            raise HTTPException(
                status_code=400,
                detail="The selected image is empty."
            )

        if len(image_data) > MAX_IMAGE_SIZE:
            raise HTTPException(
                status_code=400,
                detail="Review image must be 5 MB or less."
            )

        extension = get_image_extension(image_data)

        if not extension:
            raise HTTPException(
                status_code=400,
                detail="Invalid image file. Please upload a valid JPG, PNG or WEBP image."
            )

        expected_extension = ALLOWED_IMAGE_TYPES[image.content_type]

        if extension != expected_extension:
            raise HTTPException(
                status_code=400,
                detail="Image file type does not match its content."
            )

        filename = f"{uuid.uuid4().hex}{extension}"

        file_path = os.path.join(
            UPLOAD_DIR,
            filename
        )

        with open(file_path, "wb") as image_file:
            image_file.write(image_data)

        return f"/uploads/{filename}"

    except HTTPException:
        raise

    except OSError:
        raise HTTPException(
            status_code=500,
            detail="Could not save the review image."
        )

    finally:
        await image.close()


def delete_uploaded_image(image_url: Optional[str]):
    """
    Remove a newly uploaded image if its database save fails.
    """

    if not image_url:
        return

    filename = os.path.basename(image_url)

    if filename != image_url.replace("/uploads/", ""):
        return

    file_path = os.path.join(
        UPLOAD_DIR,
        filename
    )

    try:
        if os.path.isfile(file_path):
            os.remove(file_path)
    except OSError:
        pass


# ==================================================
# INPUT MODELS
# ==================================================

class OrderStatusInput(BaseModel):
    status: Literal[
        "Received",
        "Processing",
        "Shipped",
        "Out for Delivery",
        "Delivered",
        "Cancelled",
    ]


class PaymentStatusInput(BaseModel):
    status: Literal["Pending", "Received"]


class ProductInput(BaseModel):
    name: str = Field(min_length=2, max_length=180)
    category: str = Field(min_length=2, max_length=30)
    type: str = Field(default="Essentials", min_length=2, max_length=60)
    description: str = ""
    price: float = Field(gt=0)
    image_url: str = ""
    stock: int = Field(default=0, ge=0)


class AdminAccountUpdateInput(BaseModel):
    current_password: str = Field(min_length=1, max_length=72)
    new_email: Optional[EmailStr] = None
    new_password: Optional[str] = Field(default=None, min_length=8, max_length=72)


# ==================================================
# AUTHENTICATION
# ==================================================

def token_for(user: User) -> str:
    payload = {
        "sub": str(user.id),
        "role": user.role,
        "tv": int(getattr(user, "token_version", 0) or 0),
        "exp": datetime.utcnow() + timedelta(hours=8),
    }

    return jwt.encode(
        payload,
        SECRET_KEY,
        algorithm=ALGORITHM
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    try:
        payload = jwt.decode(
            credentials.credentials,
            SECRET_KEY,
            algorithms=[ALGORITHM],
        )

        user_id = payload.get("sub")

        if not user_id:
            raise HTTPException(
                status_code=401,
                detail="Invalid authentication token"
            )

        user_id = int(user_id)

    except (JWTError, ValueError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    user = db.query(User).filter(
        User.id == user_id
    ).first()

    if not user:
        raise HTTPException(
            status_code=401,
            detail="User not found"
        )

    token_version = int(payload.get("tv", 0) or 0)
    current_version = int(getattr(user, "token_version", 0) or 0)

    if token_version != current_version:
        raise HTTPException(
            status_code=401,
            detail="Your session has expired. Please sign in again."
        )

    return user


def admin_required(
    user: User = Depends(get_current_user)
):
    if user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Admin access required"
        )

    return user


# ==================================================
# ORDER RESPONSE FORMAT
# ==================================================

def order_to_dict(
    order: Order,
    include_customer: bool = True
):
    items = []

    for item in order.items:
        items.append({
            "id": item.id,
            "product_id": item.product_id,
            "product_name": item.product_name,
            "unit_price": float(item.unit_price),
            "quantity": item.quantity,
            "size": item.size,
            "subtotal": round(
                float(item.unit_price) * item.quantity,
                2
            ),
            "reviewed": item.review is not None,
            "review_id": (
                item.review.id if item.review else None
            ),
        })

    requests = []

    for request in order.requests:
        requests.append({
            "id": request.id,
            "request_type": request.request_type,
            "reason": request.reason,
            "details": request.details or "",
            "status": request.status,
            "created_at": request.created_at,
            "updated_at": request.updated_at,
        })

    result = {
        "id": order.id,
        "status": order.status,
        "total": float(order.total or 0),
        "payment_method": order.payment_method,
        "payment_status": order.payment_status,
        "payment_id": order.payment_id,
        "cancellation_reason": order.cancellation_reason,
        "created_at": order.created_at,
        "items": items,
        "requests": requests,
    }

    if include_customer:
        result.update({
            "customer_name": order.customer_name,
            "email": order.email,
            "phone": order.phone,
            "address": order.address,
        })

    return result


# ==================================================
# RESTORE STOCK WHEN ORDER IS CANCELLED
# ==================================================

def restore_order_stock(
    order: Order,
    db: Session
):
    for item in order.items:
        if item.product_id is None:
            continue

        product = db.query(Product).filter(
            Product.id == item.product_id
        ).first()

        if product:
            product.stock += item.quantity


# ==================================================
# CREATE ORDER
# ==================================================

def create_order(
    data: OrderInput,
    current_user: User,
    db: Session,
    payment_method: str
):
    if not data.items:
        raise HTTPException(
            status_code=400,
            detail="Order must contain at least one item"
        )

    total = 0.0
    products_to_update = []

    for item in data.items:
        product = db.query(Product).filter(
            Product.id == item.product_id
        ).first()

        if not product:
            raise HTTPException(
                status_code=404,
                detail=f"Product {item.product_id} was not found"
            )

        if product.stock < item.quantity:
            raise HTTPException(
                status_code=409,
                detail=f"Insufficient stock for {product.name}"
            )

        total += float(product.price) * item.quantity

        products_to_update.append((
            product,
            item.quantity,
            item.size
        ))

    if payment_method == "Online":
        payment_status = "Awaiting WhatsApp Instructions (Demo)"
    else:
        payment_status = "Pending"

    try:
        order = Order(
            customer_name=current_user.name,
            email=current_user.email,
            phone=data.phone,
            address=data.address,
            total=round(total, 2),
            status="Received",
            payment_method=payment_method,
            payment_status=payment_status,
        )

        db.add(order)
        db.flush()

        for product, quantity, size in products_to_update:
            order_item = OrderItem(
                order_id=order.id,
                product_id=product.id,
                product_name=product.name,
                unit_price=product.price,
                quantity=quantity,
                size=size,
            )

            db.add(order_item)
            product.stock -= quantity

        db.commit()
        db.refresh(order)

        response = {
            "message": "Demo order created successfully",
            "order_id": order.id,
            "status": order.status,
            "total": float(order.total),
            "payment_method": order.payment_method,
            "payment_status": order.payment_status,
        }

        if payment_method == "Online":
            response["notice"] = (
                "WhatsApp enquiry only. Payment has not been "
                "verified or recorded by this website."
            )

        return response

    except Exception:
        db.rollback()
        raise


# ==================================================
# EMAIL PREVIEW
# ==================================================

@app.get("/email-preview", response_class=HTMLResponse)
def email_preview():
    sample_order = {
        "customer_name": "Fashion Hub Customer",
        "order_id": 101,
        "order_date": "1 December 2026",
        "order_status": "Received",
        "items": [
            {
                "product_name": "Women's Floral Dress",
                "size": "M",
                "quantity": 1,
                "unit_price": 799,
            },
            {
                "product_name": "Casual Top",
                "size": "L",
                "quantity": 2,
                "unit_price": 499,
            },
        ],
        "total": 1797,
        "delivery_address": "Sample Delivery Address, Mumbai",
    }

    return generate_order_email(sample_order)


# ==================================================
# HOME AND HEALTH
# ==================================================

@app.get("/")
def home():
    return {
        "message": "Fashion Hub API is running",
        "version": "7.1.0"
    }


@app.get("/health")
def health():
    return {"status": "ok"}


# ==================================================
# REGISTER
# ==================================================

@app.post("/auth/register")
def register(
    data: RegisterInput,
    db: Session = Depends(get_db)
):
    email = str(data.email).lower().strip()

    existing_user = db.query(User).filter(
        User.email == email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Email already registered"
        )

    user = User(
        name=data.name,
        email=email,
        password_hash=pwd.hash(data.password),
        role="customer",
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return {
        "message": "Account created successfully",
        "user_id": user.id
    }


# ==================================================
# LOGIN
# ==================================================

@app.post("/auth/login")
def login(
    data: LoginInput,
    db: Session = Depends(get_db)
):
    email = str(data.email).lower().strip()

    user = db.query(User).filter(
        User.email == email
    ).first()

    if not user or not pwd.verify(
        data.password,
        user.password_hash
    ):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password"
        )

    if (
        ADMIN_EMAIL
        and user.email.lower() == ADMIN_EMAIL
        and user.role != "admin"
    ):
        existing_admin = db.query(User).filter(
            User.role == "admin"
        ).first()

        # ADMIN_EMAIL is only an initial bootstrap mechanism.
        # Once an admin exists, changing the admin email will not allow
        # somebody else to register the old configured email and gain access.
        if not existing_admin:
            user.role = "admin"
            db.commit()
            db.refresh(user)

    return {
        "access_token": token_for(user),
        "token_type": "bearer",
        "role": user.role,
        "email": user.email,
        "name": user.name,
    }


# ==================================================
# ADMIN ACCOUNT SETTINGS
# ==================================================

@app.get("/admin/account")
def get_admin_account(
    admin: User = Depends(admin_required),
):
    return {
        "name": admin.name,
        "email": admin.email,
    }


@app.patch("/admin/account")
def update_admin_account(
    data: AdminAccountUpdateInput,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_required),
):
    if not data.new_email and not data.new_password:
        raise HTTPException(
            status_code=400,
            detail="Enter a new email address or a new password."
        )

    if not pwd.verify(data.current_password, admin.password_hash):
        raise HTTPException(
            status_code=401,
            detail="Your current password is incorrect."
        )

    if data.new_email:
        new_email = str(data.new_email).strip().lower()

        existing_user = db.query(User).filter(
            func.lower(User.email) == new_email,
            User.id != admin.id
        ).first()

        if existing_user:
            raise HTTPException(
                status_code=409,
                detail="This email address is already registered."
            )

        admin.email = new_email

    if data.new_password:
        if len(data.new_password.encode("utf-8")) > 72:
            raise HTTPException(
                status_code=400,
                detail="Password must be no longer than 72 bytes."
            )

        admin.password_hash = pwd.hash(data.new_password)

    # Invalidate every previously issued token for this admin account.
    admin.token_version = int(getattr(admin, "token_version", 0) or 0) + 1

    db.commit()
    db.refresh(admin)

    return {
        "message": "Admin account updated successfully. Please use your new login details next time.",
        "access_token": token_for(admin),
        "token_type": "bearer",
        "role": admin.role,
        "email": admin.email,
        "name": admin.name,
    }


# ==================================================
# PUBLIC PRODUCTS
# ==================================================

@app.get("/products")
def list_products(
    category: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Product)

    if category:
        query = query.filter(
            Product.category.ilike(category)
        )

    return query.order_by(
        Product.id.desc()
    ).all()


# ==================================================
# PUBLIC PRODUCT REVIEWS
# Anyone can view reviews for a product.
# ==================================================

@app.get("/products/{product_id}/reviews")
def get_product_reviews(
    product_id: int,
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    review_stats = db.query(
        func.count(Review.id),
        func.avg(Review.rating)
    ).filter(
        Review.product_id == product_id
    ).first()

    review_count = review_stats[0] or 0
    average_rating = float(review_stats[1] or 0)

    reviews = db.query(Review).filter(
        Review.product_id == product_id
    ).order_by(
        Review.created_at.desc()
    ).all()

    return {
        "product_id": product_id,
        "product_name": product.name,
        "review_count": review_count,
        "average_rating": round(average_rating, 1),
        "reviews": [
            {
                "id": review.id,
                "customer_name": review.user.name,
                "rating": review.rating,
                "title": review.title,
                "comment": review.comment,
                "image_url": review.image_url,
                "created_at": review.created_at,
                "verified_purchase": True,
            }
            for review in reviews
        ],
    }


# ==================================================
# CUSTOMER CHECKOUT - COD
# ==================================================

@app.post("/orders")
def create_cod_order(
    data: OrderInput,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if data.payment_method != "COD":
        raise HTTPException(
            status_code=400,
            detail="Choose COD for this endpoint"
        )

    return create_order(
        data,
        current_user,
        db,
        "COD"
    )


# ==================================================
# CUSTOMER CHECKOUT - ONLINE WHATSAPP ENQUIRY
# ==================================================

@app.post("/demo-online-orders")
def create_whatsapp_enquiry_order(
    data: OrderInput,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if data.payment_method != "Online":
        raise HTTPException(
            status_code=400,
            detail="Choose Online for this endpoint"
        )

    return create_order(
        data,
        current_user,
        db,
        "Online"
    )


# ==================================================
# CUSTOMER EMAIL PREVIEW
# ==================================================

@app.get(
    "/my-orders/{order_id}/email-preview",
    response_class=HTMLResponse
)
def customer_order_email_preview(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.query(Order).filter(
        Order.id == order_id,
        Order.email == current_user.email
    ).first()

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    items = [
        {
            "product_name": item.product_name,
            "size": item.size,
            "quantity": item.quantity,
            "unit_price": float(item.unit_price),
        }
        for item in order.items
    ]

    order_data = {
        "customer_name": order.customer_name,
        "order_id": order.id,
        "order_date": (
            order.created_at.strftime("%d %B %Y")
            if order.created_at
            else "Date unavailable"
        ),
        "order_status": order.status,
        "items": items,
        "total": float(order.total),
        "delivery_address": order.address,
    }

    return generate_order_email(order_data)


# ==================================================
# CUSTOMER MY ORDERS
# ==================================================

@app.get("/my-orders")
def my_orders(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    orders = db.query(Order).filter(
        Order.email == current_user.email
    ).order_by(
        Order.created_at.desc()
    ).all()

    return [
        order_to_dict(order)
        for order in orders
    ]


# ==================================================
# CUSTOMER SUBMITS A PRODUCT REVIEW WITH OPTIONAL PHOTO
# Only delivered orders are eligible.
# One review per purchased order item.
# ==================================================

@app.post("/my-orders/{order_id}/items/{item_id}/review")
async def create_product_review(
    order_id: int,
    item_id: int,
    rating: int = Form(..., ge=1, le=5),
    title: str = Form(..., min_length=2, max_length=120),
    comment: str = Form(..., min_length=5, max_length=2000),
    image: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.query(Order).filter(
        Order.id == order_id,
        Order.email == current_user.email
    ).first()

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    if order.status != "Delivered":
        raise HTTPException(
            status_code=400,
            detail="You can review a product only after the order is delivered."
        )

    order_item = db.query(OrderItem).filter(
        OrderItem.id == item_id,
        OrderItem.order_id == order.id
    ).first()

    if not order_item:
        raise HTTPException(
            status_code=404,
            detail="Product item was not found in this order."
        )

    if order_item.product_id is None:
        raise HTTPException(
            status_code=400,
            detail="This order item is not linked to a product."
        )

    product = db.query(Product).filter(
        Product.id == order_item.product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    existing_review = db.query(Review).filter(
        Review.order_item_id == order_item.id
    ).first()

    if existing_review:
        raise HTTPException(
            status_code=409,
            detail="You have already reviewed this purchased item."
        )

    clean_title = title.strip()
    clean_comment = comment.strip()

    if len(clean_title) < 2:
        raise HTTPException(
            status_code=400,
            detail="Review title must contain at least 2 characters."
        )

    if len(clean_comment) < 5:
        raise HTTPException(
            status_code=400,
            detail="Review comment must contain at least 5 characters."
        )

    image_url = await save_review_image(image)

    review = Review(
        user_id=current_user.id,
        product_id=product.id,
        order_id=order.id,
        order_item_id=order_item.id,
        rating=rating,
        title=clean_title,
        comment=clean_comment,
        image_url=image_url,
    )

    try:
        db.add(review)
        db.commit()
        db.refresh(review)

    except Exception:
        db.rollback()
        delete_uploaded_image(image_url)

        raise HTTPException(
            status_code=409,
            detail="This item may already have a review. Please refresh your orders."
        )

    return {
        "message": "Your review was submitted successfully.",
        "review": {
            "id": review.id,
            "product_id": review.product_id,
            "order_id": review.order_id,
            "order_item_id": review.order_item_id,
            "rating": review.rating,
            "title": review.title,
            "comment": review.comment,
            "image_url": review.image_url,
            "customer_name": current_user.name,
            "verified_purchase": True,
            "created_at": review.created_at,
        }
    }


# ==================================================
# CUSTOMER CANCEL ORDER
# Allowed only before shipment.
# ==================================================

@app.post("/my-orders/{order_id}/cancel")
def cancel_my_order(
    order_id: int,
    data: CancelOrderInput,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.query(Order).filter(
        Order.id == order_id,
        Order.email == current_user.email
    ).first()

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    if order.status not in ["Received", "Processing"]:
        raise HTTPException(
            status_code=400,
            detail="This order can only be cancelled before it is shipped."
        )

    restore_order_stock(order, db)

    order.status = "Cancelled"

    order.cancellation_reason = (
        data.reason or "Customer requested cancellation"
    ).strip()

    db.commit()
    db.refresh(order)

    return {
        "message": "Order cancelled successfully",
        "order_id": order.id,
        "status": order.status,
        "cancellation_reason": order.cancellation_reason,
    }


# ==================================================
# CUSTOMER RETURN / EXCHANGE REQUEST
# Allowed only after Delivered.
# ==================================================

@app.post("/my-orders/{order_id}/requests")
def create_order_request(
    order_id: int,
    data: OrderRequestInput,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.query(Order).filter(
        Order.id == order_id,
        Order.email == current_user.email
    ).first()

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    if order.status != "Delivered":
        raise HTTPException(
            status_code=400,
            detail="Return and exchange requests are available only after delivery."
        )

    existing_request = db.query(OrderRequest).filter(
        OrderRequest.order_id == order.id,
        OrderRequest.status.in_(["Pending", "Approved"])
    ).first()

    if existing_request:
        raise HTTPException(
            status_code=409,
            detail="There is already an active return or exchange request for this order."
        )

    order_request = OrderRequest(
        order_id=order.id,
        request_type=data.request_type,
        reason=data.reason.strip(),
        details=(data.details or "").strip(),
        status="Pending",
    )

    db.add(order_request)
    db.commit()
    db.refresh(order_request)

    return {
        "message": (
            f"{order_request.request_type} request submitted successfully"
        ),
        "request": {
            "id": order_request.id,
            "order_id": order.id,
            "request_type": order_request.request_type,
            "reason": order_request.reason,
            "details": order_request.details,
            "status": order_request.status,
        },
    }


# ==================================================
# ADMIN DASHBOARD STATISTICS
# ==================================================

@app.get("/admin/stats")
def admin_stats(
    db: Session = Depends(get_db),
    admin: User = Depends(admin_required),
):
    total_products = db.query(Product).count()
    total_orders = db.query(Order).count()

    total_customers = db.query(User).filter(
        User.role == "customer"
    ).count()

    total_order_value = sum(
        float(order.total or 0)
        for order in db.query(Order).all()
    )

    return {
        "total_products": total_products,
        "total_orders": total_orders,
        "total_customers": total_customers,
        "total_order_value": round(total_order_value, 2),
        "total_sales": round(total_order_value, 2),
        "notice": (
            "Order value is not the same as verified revenue "
            "or payments received."
        ),
    }


# ==================================================
# ADMIN IMAGE UPLOAD
# ==================================================

@app.post("/admin/upload-image")
async def upload_product_image(
    file: UploadFile = File(...),
    admin: User = Depends(admin_required),
):
    allowed_types = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
    }

    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="Only JPG, PNG and WEBP images are allowed."
        )

    try:
        image_data = await file.read(MAX_IMAGE_SIZE + 1)

        if not image_data:
            raise HTTPException(
                status_code=400,
                detail="Please select an image."
            )

        if len(image_data) > MAX_IMAGE_SIZE:
            raise HTTPException(
                status_code=400,
                detail="Image size must be 5 MB or less."
            )

        extension = get_image_extension(image_data)

        if not extension or extension != allowed_types[file.content_type]:
            raise HTTPException(
                status_code=400,
                detail="Invalid image file. Please upload a valid JPG, PNG or WEBP image."
            )

        filename = f"{uuid.uuid4().hex}{extension}"

        file_path = os.path.join(
            UPLOAD_DIR,
            filename
        )

        with open(file_path, "wb") as image_file:
            image_file.write(image_data)

    except HTTPException:
        raise

    except OSError:
        raise HTTPException(
            status_code=500,
            detail="Could not save the uploaded image."
        )

    finally:
        await file.close()

    return {
        "message": "Image uploaded successfully",
        "image_url": f"/uploads/{filename}",
    }


# ==================================================
# ADMIN PRODUCT MANAGEMENT
# ==================================================

@app.get("/admin/products")
def admin_products(
    db: Session = Depends(get_db),
    admin: User = Depends(admin_required),
):
    return db.query(Product).order_by(
        Product.id.desc()
    ).all()


@app.post("/admin/products")
def add_product(
    data: ProductInput,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_required),
):
    product = Product(**data.model_dump())

    db.add(product)
    db.commit()
    db.refresh(product)

    return {
        "message": "Product added successfully",
        "product": product
    }


@app.put("/admin/products/{product_id}")
def update_product(
    product_id: int,
    data: ProductInput,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_required),
):
    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    for field, value in data.model_dump().items():
        setattr(product, field, value)

    db.commit()
    db.refresh(product)

    return {
        "message": "Product updated successfully",
        "product": product
    }


@app.delete("/admin/products/{product_id}")
def delete_product(
    product_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_required),
):
    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    db.delete(product)
    db.commit()

    return {
        "message": "Product deleted successfully"
    }


# ==================================================
# ADMIN VIEW ORDERS
# ==================================================

@app.get("/admin/orders")
def admin_orders(
    db: Session = Depends(get_db),
    admin: User = Depends(admin_required),
):
    orders = db.query(Order).order_by(
        Order.created_at.desc()
    ).all()

    return [
        order_to_dict(order)
        for order in orders
    ]


# ==================================================
# ADMIN UPDATE ORDER STATUS
# ==================================================

@app.patch("/admin/orders/{order_id}/status")
def update_order_status(
    order_id: int,
    data: OrderStatusInput,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_required),
):
    order = db.query(Order).filter(
        Order.id == order_id
    ).first()

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    if order.status in ["Cancelled", "Delivered"]:
        raise HTTPException(
            status_code=400,
            detail="Delivered or cancelled orders cannot be changed through this action."
        )

    if data.status == "Cancelled":
        if order.status not in ["Received", "Processing"]:
            raise HTTPException(
                status_code=400,
                detail="An order cannot be cancelled after it has shipped."
            )

        restore_order_stock(order, db)
        order.cancellation_reason = "Cancelled by admin"

    order.status = data.status

    db.commit()
    db.refresh(order)

    return {
        "message": "Order status updated successfully",
        "order_id": order.id,
        "status": order.status,
        "payment_status": order.payment_status,
    }


# ==================================================
# ADMIN UPDATE PAYMENT STATUS
# This stores an admin-entered order record only.
# ==================================================

@app.patch("/admin/orders/{order_id}/payment-status")
def update_payment_status(
    order_id: int,
    data: PaymentStatusInput,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_required),
):
    order = db.query(Order).filter(
        Order.id == order_id
    ).first()

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    order.payment_status = data.status

    db.commit()
    db.refresh(order)

    return {
        "message": "Payment status record updated successfully",
        "order_id": order.id,
        "payment_status": order.payment_status
    }


# ==================================================
# ADMIN RETURN / EXCHANGE REQUESTS
# ==================================================

@app.get("/admin/order-requests")
def admin_order_requests(
    db: Session = Depends(get_db),
    admin: User = Depends(admin_required),
):
    requests = db.query(OrderRequest).order_by(
        OrderRequest.created_at.desc()
    ).all()

    result = []

    for request in requests:
        order = request.order

        result.append({
            "id": request.id,
            "order_id": request.order_id,
            "customer_name": (
                order.customer_name if order else ""
            ),
            "customer_email": (
                order.email if order else ""
            ),
            "request_type": request.request_type,
            "reason": request.reason,
            "details": request.details or "",
            "status": request.status,
            "created_at": request.created_at,
            "updated_at": request.updated_at,
        })

    return result


@app.patch("/admin/order-requests/{request_id}/status")
def update_order_request_status(
    request_id: int,
    data: OrderRequestStatusInput,
    db: Session = Depends(get_db),
    admin: User = Depends(admin_required),
):
    order_request = db.query(OrderRequest).filter(
        OrderRequest.id == request_id
    ).first()

    if not order_request:
        raise HTTPException(
            status_code=404,
            detail="Request not found"
        )

    order_request.status = data.status
    order_request.updated_at = datetime.utcnow()

    db.commit()
    db.refresh(order_request)

    return {
        "message": "Customer request status updated",
        "request_id": order_request.id,
        "status": order_request.status,
    }


# ==================================================
# SERVE PRODUCT AND REVIEW IMAGES
# ==================================================

app.mount(
    "/uploads",
    StaticFiles(directory=UPLOAD_DIR),
    name="uploads"
)
