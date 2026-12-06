from pydantic import BaseModel, EmailStr, Field
from typing import List, Literal, Optional


# ==========================================
# REGISTER INPUT
# ==========================================

class RegisterInput(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8)


# ==========================================
# LOGIN INPUT
# ==========================================

class LoginInput(BaseModel):
    email: EmailStr
    password: str


# ==========================================
# ORDER ITEM INPUT
# ==========================================

class OrderItemInput(BaseModel):
    product_id: int
    quantity: int = Field(ge=1, le=20)
    size: str = "M"


# ==========================================
# ORDER INPUT
# ==========================================

class OrderInput(BaseModel):
    customer_name: str
    email: EmailStr
    phone: str
    address: str
    items: List[OrderItemInput]
    payment_method: Literal["COD", "Online"] = "COD"


# ==========================================
# ORDER CANCELLATION INPUT
# ==========================================

class CancelOrderInput(BaseModel):
    reason: Optional[str] = Field(
        default="Customer requested cancellation",
        max_length=300
    )


# ==========================================
# RETURN / EXCHANGE REQUEST INPUT
# ==========================================

class OrderRequestInput(BaseModel):
    request_type: Literal["Return", "Exchange"]
    reason: str = Field(min_length=3, max_length=180)
    details: Optional[str] = Field(default="", max_length=1000)


# ==========================================
# ADMIN RETURN / EXCHANGE REQUEST STATUS
# ==========================================

class OrderRequestStatusInput(BaseModel):
    status: Literal["Pending", "Approved", "Rejected", "Completed"]
