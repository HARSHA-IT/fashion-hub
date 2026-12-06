from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    DateTime,
    Text,
    ForeignKey,
)
from sqlalchemy.orm import relationship
from datetime import datetime

from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), default="customer", nullable=False)
    # Incremented whenever admin credentials change to invalidate old JWTs.
    token_version = Column(Integer, default=0, nullable=False)

    reviews = relationship("Review", back_populates="user")


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(180), nullable=False)
    category = Column(String(30), nullable=False)
    type = Column(String(60), default="Essentials", nullable=False)
    description = Column(Text, default="")
    price = Column(Float, nullable=False)
    image_url = Column(String(700), default="")
    stock = Column(Integer, default=0)

    reviews = relationship(
        "Review",
        back_populates="product",
        cascade="all, delete-orphan",
    )


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    customer_name = Column(String(120), nullable=False)
    email = Column(String(255), nullable=False)
    phone = Column(String(30), nullable=False)
    address = Column(Text, nullable=False)
    status = Column(String(40), default="Received")
    total = Column(Float, default=0)
    payment_method = Column(String(30), default="COD", nullable=False)
    payment_status = Column(String(40), default="Pending", nullable=False)
    payment_id = Column(String(255), nullable=True)
    cancellation_reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    items = relationship(
        "OrderItem",
        back_populates="order",
        cascade="all, delete-orphan",
    )

    requests = relationship(
        "OrderRequest",
        back_populates="order",
        cascade="all, delete-orphan",
    )

    reviews = relationship("Review", back_populates="order")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    product_id = Column(Integer, nullable=True)
    product_name = Column(String(180), nullable=False)
    unit_price = Column(Float, nullable=False)
    quantity = Column(Integer, nullable=False)
    size = Column(String(20), default="M", nullable=False)

    order = relationship("Order", back_populates="items")

    review = relationship(
        "Review",
        back_populates="order_item",
        uselist=False,
        cascade="all, delete-orphan",
    )


class Review(Base):
    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    order_item_id = Column(
        Integer,
        ForeignKey("order_items.id"),
        nullable=False,
        unique=True,
    )

    rating = Column(Integer, nullable=False)
    title = Column(String(120), nullable=False)
    comment = Column(Text, nullable=False)
    image_url = Column(String(700), nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="reviews")
    product = relationship("Product", back_populates="reviews")
    order = relationship("Order", back_populates="reviews")
    order_item = relationship("OrderItem", back_populates="review")


class OrderRequest(Base):
    __tablename__ = "order_requests"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False, index=True)
    request_type = Column(String(20), nullable=False)
    reason = Column(String(180), nullable=False)
    details = Column(Text, default="")
    status = Column(String(30), default="Pending", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
    )

    order = relationship("Order", back_populates="requests")


class PaymentAttempt(Base):
    __tablename__ = "payment_attempts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    razorpay_order_id = Column(String(255), unique=True, nullable=False)
    amount = Column(Float, nullable=False)
    status = Column(String(30), default="Created", nullable=False)
    razorpay_payment_id = Column(String(255), nullable=True)
    failure_reason = Column(Text, nullable=True)
    customer_name = Column(String(120), nullable=False)
    email = Column(String(255), nullable=False)
    phone = Column(String(30), nullable=False)
    address = Column(Text, nullable=False)
    items_json = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
    )
