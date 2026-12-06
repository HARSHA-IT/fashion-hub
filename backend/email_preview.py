
import os
from jinja2 import Environment, FileSystemLoader, select_autoescape

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

env = Environment(
    loader=FileSystemLoader(BASE_DIR),
    autoescape=select_autoescape(["html", "xml"])
)


def generate_order_email(order):

    template = env.get_template("email_template.html")

    return template.render(
        customer_name=order["customer_name"],
        order_id=order["order_id"],
        order_date=order["order_date"],
        order_status=order["order_status"],
        items=order["items"],
        total=order["total"],
        delivery_address=order["delivery_address"]
    )


# Sample order for local preview
if __name__ == "__main__":

    sample_order = {
        "customer_name": "Fashion Hub Customer",
        "order_id": 101,
        "order_date": "17 November 2026",
        "order_status": "Received",
        "items": [
            {
                "product_name": "Women's Floral Dress",
                "size": "M",
                "quantity": 1,
                "unit_price": 799
            },
            {
                "product_name": "Casual Top",
                "size": "L",
                "quantity": 2,
                "unit_price": 499
            }
        ],
        "total": 1797,
        "delivery_address": "Sample Delivery Address, Mumbai"
    }

    email_html = generate_order_email(sample_order)

    preview_path = os.path.join(BASE_DIR, "preview.html")

    with open(preview_path, "w", encoding="utf-8") as file:
        file.write(email_html)

    print("Email preview generated successfully!")
    print(f"Preview location: {preview_path}")
