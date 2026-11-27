from datetime import datetime
import uuid
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "full_name": "Aarav Mehta",
                "email": "aarav@knowflow.ai",
                "password": "StrongPassword!2026",
            }
        }
    )


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "email": "aarav@knowflow.ai",
                "password": "StrongPassword!2026",
            }
        }
    )


class UserPublic(BaseModel):
    id: uuid.UUID
    full_name: str
    email: EmailStr
    account_status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserPublic
