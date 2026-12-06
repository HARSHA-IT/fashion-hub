
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';

import {
  Package,
  ArrowRight,
  RefreshCw,
  CreditCard,
  CheckCircle2,
  Clock,
  Truck,
  ShoppingBag,
  Mail,
  X,
  RotateCcw,
  Repeat,
  MessageCircle
} from 'lucide-react';

import { money } from './data';
import ProductReviews from './ProductReviews';

const API = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000'
).replace(/\/$/, '');

const WHATSAPP_NUMBER = '919619171715';

function formatDate(value) {
  if (!value) return 'Date unavailable';

  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });
}

const trackingSteps = [
  {
    status: 'Received',
    title: 'Order Placed',
    description: 'Your order has been received.',
    icon: ShoppingBag
  },
  {
    status: 'Processing',
    title: 'Processing',
    description: 'Your order is being prepared.',
    icon: Package
  },
  {
    status: 'Shipped',
    title: 'Shipped',
    description: 'Your order has been dispatched.',
    icon: Truck
  },
  {
    status: 'Out for Delivery',
    title: 'Out for Delivery',
    description: 'Your order is on its way.',
    icon: Truck
  },
  {
    status: 'Delivered',
    title: 'Delivered',
    description: 'Your order has been delivered successfully.',
    icon: CheckCircle2
  }
];

function getTrackingIndex(status) {
  const normalized = String(status || '').trim().toLowerCase();

  if (normalized === 'cancelled') return -1;

  const index = trackingSteps.findIndex(
    step => step.status.toLowerCase() === normalized
  );

  return index === -1 ? 0 : index;
}

function OrderTracking({ status }) {
  const normalized = String(status || '').trim().toLowerCase();

  if (normalized === 'cancelled') {
    return (
      <div className="order-tracking">
        <h4>ORDER TRACKING</h4>

        <div className="tracking-cancelled">
          <Clock size={20} />

          <div>
            <strong>Order Cancelled</strong>
            <p>This order is no longer being processed.</p>
          </div>
        </div>
      </div>
    );
  }

  const activeIndex = getTrackingIndex(status);
  const isDelivered = normalized === 'delivered';

  return (
    <div className="order-tracking">
      <h4>ORDER TRACKING</h4>

      <div className="tracking-timeline">
        {trackingSteps.map((step, index) => {
          const Icon = step.icon;
          const completed = index <= activeIndex;
          const current = index === activeIndex;

          return (
            <div
              className={`tracking-step ${completed ? 'completed' : ''} ${current ? 'current' : ''}`}
              key={step.status}
            >
              <div className="tracking-marker">
                <Icon size={18} />
              </div>

              <div className="tracking-content">
                <strong>{step.title}</strong>
                <p>{step.description}</p>

                {current && (
                  <span className="tracking-current">
                    {isDelivered
                      ? 'SUCCESSFULLY DELIVERED'
                      : 'CURRENT STATUS'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const returnReasons = [
  'Wrong item received',
  'Damaged item',
  'Item not as described',
  'Size issue',
  'Quality issue',
  'Other'
];

const exchangeReasons = [
  'Size exchange',
  'Different colour',
  'Different product',
  'Wrong item received',
  'Damaged item',
  'Other'
];

function RequestStatus({ status }) {
  const value = status || 'Pending';
  const normalized = value.toLowerCase();

  return (
    <span className={`request-status ${normalized}`}>
      {value}
    </span>
  );
}

function RequestModal({
  order,
  requestType,
  onClose,
  onSubmit,
  submitting
}) {
  const reasons = requestType === 'Return'
    ? returnReasons
    : exchangeReasons;

  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');

  const handleSubmit = event => {
    event.preventDefault();

    if (!reason) {
      alert('Please select a reason.');
      return;
    }

    onSubmit({
      request_type: requestType,
      reason,
      details
    });
  };

  return (
    <div
      className="request-modal-overlay"
      onClick={onClose}
    >
      <div
        className="request-modal"
        onClick={event => event.stopPropagation()}
      >
        <div className="request-modal-header">
          <div>
            <span className="eyebrow">
              ORDER #{order.id}
            </span>

            <h2>
              {requestType === 'Return'
                ? 'Request a return'
                : 'Request an exchange'}
            </h2>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X />
          </button>
        </div>

        <p className="muted">
          {requestType === 'Return'
            ? 'Please tell us why you would like to return this order.'
            : 'Please tell us why you would like to exchange this order.'}
        </p>

        <form onSubmit={handleSubmit}>
          <label>
            Select reason

            <select
              value={reason}
              onChange={event => setReason(event.target.value)}
              required
            >
              <option value="">Choose a reason</option>

              {reasons.map(item => (
                <option value={item} key={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>

          <label>
            Additional details (optional)

            <textarea
              rows="4"
              value={details}
              onChange={event => setDetails(event.target.value)}
              placeholder="Please provide additional information..."
            />
          </label>

          <div className="request-modal-actions">
            <button
              type="button"
              className="outline-btn"
              onClick={onClose}
              disabled={submitting}
            >
              CANCEL
            </button>

            <button
              type="submit"
              className="btn btn-dark"
              disabled={submitting}
            >
              {submitting
                ? 'SUBMITTING...'
                : `SUBMIT ${requestType.toUpperCase()} REQUEST`}
            </button>
          </div>
        </form>

        <small className="muted">
          This submits a request for review. It does not automatically
          approve a return, refund or exchange.
        </small>
      </div>
    </div>
  );
}

/* UPDATED RETURN / EXCHANGE REQUEST CARDS */

function OrderRequests({ requests, orderId }) {
  if (!requests || requests.length === 0) {
    return null;
  }

  return (
    <div className="order-requests">
      <style>{`
        .fh-request-section {
          margin: 20px 0;
        }

        .fh-request-section > h4 {
          margin: 0 0 12px;
          font-size: 12px;
          letter-spacing: 1.2px;
        }

        .fh-request-card {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          padding: 15px;
          margin-bottom: 10px;
          border: 1px solid #e8e3dc;
          border-radius: 10px;
          background: #fff;
        }

        .fh-request-icon {
          width: 34px;
          height: 34px;
          min-width: 34px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
        }

        .fh-request-icon.approved {
          color: #247447;
          background: #eaf6ee;
        }

        .fh-request-icon.pending {
          color: #956b22;
          background: #fbf3df;
        }

        .fh-request-icon.rejected {
          color: #b33b3b;
          background: #fbeaea;
        }

        .fh-request-content {
          flex: 1;
          min-width: 0;
        }

        .fh-request-title-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
          margin-bottom: 7px;
        }

        .fh-request-title {
          font-size: 14px;
          font-weight: 700;
          color: #252525;
        }

        .fh-request-badge {
          padding: 5px 9px;
          border-radius: 20px;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: .5px;
          text-transform: uppercase;
        }

        .fh-request-badge.approved {
          color: #247447;
          background: #eaf6ee;
        }

        .fh-request-badge.pending {
          color: #956b22;
          background: #fbf3df;
        }

        .fh-request-badge.rejected {
          color: #b33b3b;
          background: #fbeaea;
        }

        .fh-request-description {
          margin: 5px 0;
          color: #68645f;
          font-size: 12px;
          line-height: 1.6;
        }

        .fh-request-meta {
          margin-top: 7px;
          color: #888;
          font-size: 11px;
        }

        .fh-refund-note {
          margin: 10px 0;
          padding: 10px 12px;
          border-radius: 7px;
          background: #f7f5f1;
          color: #514b44;
          font-size: 12px;
          line-height: 1.6;
        }

        .fh-request-whatsapp {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          margin-top: 7px;
          padding: 10px 14px;
          border-radius: 6px;
          background: #237849;
          color: white !important;
          text-decoration: none !important;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: .6px;
          transition: background .2s ease;
        }

        .fh-request-whatsapp:hover {
          background: #195f39;
        }

        .fh-request-security {
          display: block;
          margin-top: 8px;
          color: #888;
          font-size: 10px;
          line-height: 1.5;
        }

        @media (max-width: 480px) {
          .fh-request-card {
            padding: 12px;
            gap: 9px;
          }

          .fh-request-title-row {
            align-items: flex-start;
          }

          .fh-request-whatsapp {
            width: 100%;
          }
        }
      `}</style>

      <div className="fh-request-section">
        <h4>RETURN / EXCHANGE REQUESTS</h4>

        {requests.map(request => {
          const status = String(request.status || 'Pending');
          const normalizedStatus = status.trim().toLowerCase();

          const approved = [
            'approved',
            'accepted'
          ].includes(normalizedStatus);

          const rejected = normalizedStatus === 'rejected';

          const requestType = String(
            request.request_type || 'Return'
          );

          const isReturn = requestType.toLowerCase() === 'return';

          const statusClass = approved
            ? 'approved'
            : rejected
              ? 'rejected'
              : 'pending';

          const displayStatus = approved
            ? 'Approved'
            : rejected
              ? 'Rejected'
              : 'Pending';

          const message = isReturn
            ? `Hello Fashion Hub! My return request for order #${orderId} has been approved. Please confirm once my returned parcel has been received and checked, and kindly arrange the refund transfer. Please also confirm the refund amount and expected transfer date. Thank you!`
            : `Hello Fashion Hub! My exchange request for order #${orderId} has been approved. Please share the product collection details and let me know when my replacement will be dispatched. Thank you!`;

          const whatsappUrl =
            `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

          return (
            <div
              className="fh-request-card"
              key={request.id}
            >
              <div className={`fh-request-icon ${statusClass}`}>
                {approved ? (
                  <CheckCircle2 size={19} />
                ) : rejected ? (
                  <X size={19} />
                ) : (
                  <Clock size={19} />
                )}
              </div>

              <div className="fh-request-content">
                <div className="fh-request-title-row">
                  <strong className="fh-request-title">
                    {requestType} Request
                  </strong>

                  <span className={`fh-request-badge ${statusClass}`}>
                    {displayStatus}
                  </span>
                </div>

                <p className="fh-request-description">
                  Reason: {request.reason || 'Not specified'}
                </p>

                {request.details && (
                  <p className="fh-request-description">
                    Details: {request.details}
                  </p>
                )}

                {request.created_at && (
                  <p className="fh-request-meta">
                    Submitted: {formatDate(request.created_at)}
                  </p>
                )}

                {approved && isReturn && (
                  <>
                    <div className="fh-refund-note">
                      <strong>Refund information</strong>
                      <br />
                      Your refund will be transferred after your returned
                      parcel is received and checked by our team.
                      Please allow <strong>10–12 working days</strong>
                      after the parcel is received for the refund transfer.
                    </div>

                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="fh-request-whatsapp"
                    >
                      <MessageCircle size={15} />
                      ASK ABOUT MY REFUND
                    </a>

                    <small className="fh-request-security">
                      Contact us for refund updates. Never share your OTP,
                      UPI PIN or banking password.
                    </small>
                  </>
                )}

                {approved && !isReturn && (
                  <>
                    <div className="fh-refund-note">
                      <strong>Exchange approved!</strong>
                      <br />
                      Please keep the product safely packed. Our team
                      will confirm the collection details. Your replacement
                      will be arranged after the returned parcel is received
                      and checked.
                    </div>

                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="fh-request-whatsapp"
                    >
                      <MessageCircle size={15} />
                      CONTACT US ON WHATSAPP
                    </a>
                  </>
                )}

                {!approved && rejected && (
                  <p className="fh-request-description">
                    Your request was not approved. Please contact Fashion Hub
                    on WhatsApp if you need clarification.
                  </p>
                )}

                {!approved && !rejected && (
                  <p className="fh-request-description">
                    Your request has been submitted and is waiting for
                    our team to review it. We will update the status here.
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function MyOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [previewError, setPreviewError] = useState('');
  const [previewingOrderId, setPreviewingOrderId] = useState(null);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [requestType, setRequestType] = useState(null);
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);

  const loadOrders = async () => {
    const token = localStorage.getItem('fh-token');

    if (!token) {
      setError('Please sign in to view your orders.');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError('');

      const response = await axios.get(
        `${API}/my-orders`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setOrders(
        Array.isArray(response.data)
          ? response.data
          : []
      );

    } catch (err) {
      console.error('My orders error:', err);

      setError(
        err.response?.data?.detail ||
        'Could not load your orders. Please try again.'
      );

    } finally {
      setLoading(false);
    }
  };

  const previewOrderEmail = async orderId => {
    const token = localStorage.getItem('fh-token');

    if (!token) {
      setPreviewError('Please sign in to preview your order email.');
      return;
    }

    const previewWindow = window.open('', '_blank');

    if (!previewWindow) {
      setPreviewError('Please allow pop-ups to preview your email.');
      return;
    }

    previewWindow.opener = null;

    previewWindow.document.write(
      '<p style="font-family: Arial; padding: 30px;">Loading email preview...</p>'
    );

    try {
      setPreviewError('');
      setPreviewingOrderId(orderId);

      const response = await axios.get(
        `${API}/my-orders/${orderId}/email-preview`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          },
          responseType: 'text'
        }
      );

      previewWindow.document.open();
      previewWindow.document.write(response.data);
      previewWindow.document.close();

    } catch (err) {
      console.error('Email preview error:', err);

      previewWindow.close();

      setPreviewError(
        typeof err.response?.data === 'string'
          ? 'Could not open the order email preview.'
          : err.response?.data?.detail ||
          'Could not open the order email preview.'
      );

    } finally {
      setPreviewingOrderId(null);
    }
  };

  const cancelOrder = async order => {
    const status = String(order.status || '')
      .trim()
      .toLowerCase();

    if (!['received', 'processing'].includes(status)) {
      alert('Cancellation is unavailable after your order has been shipped.');
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to cancel order #${order.id}?`
    );

    if (!confirmed) return;

    const token = localStorage.getItem('fh-token');

    try {
      setActionLoading(order.id);

      await axios.post(
        `${API}/my-orders/${order.id}/cancel`,
        {
          reason: 'Customer requested cancellation'
        },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      alert('Your cancellation request has been submitted.');
      await loadOrders();

    } catch (err) {
      console.error('Cancel order error:', err);

      alert(
        err.response?.data?.detail ||
        'Unable to cancel this order.'
      );

    } finally {
      setActionLoading(null);
    }
  };

  const openRequestModal = (order, type) => {
    if (String(order.status || '').toLowerCase() !== 'delivered') {
      alert('Return and exchange requests are available only after delivery.');
      return;
    }

    setSelectedOrder(order);
    setRequestType(type);
  };

  const submitOrderRequest = async data => {
    if (!selectedOrder || !requestType) return;

    const token = localStorage.getItem('fh-token');

    if (!token) {
      alert('Please sign in again.');
      return;
    }

    try {
      setSubmittingRequest(true);

      await axios.post(
        `${API}/my-orders/${selectedOrder.id}/requests`,
        data,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      alert(
        `${requestType} request submitted successfully!\n\n` +
        'Please keep your product safely packed in suitable packaging. ' +
        'Collection arrangements will be confirmed after your request is reviewed.'
      );

      setSelectedOrder(null);
      setRequestType(null);

      await loadOrders();

    } catch (err) {
      console.error('Order request error:', err);

      alert(
        err.response?.data?.detail ||
        `Unable to submit your ${requestType.toLowerCase()} request.`
      );

    } finally {
      setSubmittingRequest(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  return (
    <main className="wrap page my-orders-page">

      <div className="breadcrumbs">
        HOME / MY ACCOUNT / MY ORDERS
      </div>

      <div className="my-orders-heading">
        <div>
          <span className="eyebrow">
            YOUR FASHION HUB ACCOUNT
          </span>

          <h1>
            My <em>orders.</em>
          </h1>

          <p className="muted">
            Keep track of your purchases and delivery updates.
          </p>
        </div>

        <button
          className="outline-btn"
          onClick={loadOrders}
          disabled={loading}
        >
          <RefreshCw size={16} />
          REFRESH
        </button>
      </div>

      {previewError && (
        <div className="empty">
          <p>{previewError}</p>
        </div>
      )}

      {loading ? (
        <div className="empty">
          Loading your orders...
        </div>

      ) : error ? (
        <div className="empty">
          <p>{error}</p>

          <Link className="btn btn-dark" to="/account">
            GO TO ACCOUNT
          </Link>
        </div>

      ) : orders.length === 0 ? (
        <div className="empty my-orders-empty">
          <Package size={48} />

          <h2>No orders yet.</h2>

          <p>
            Your orders will appear here after checkout.
          </p>

          <Link className="btn btn-dark" to="/shop">
            EXPLORE THE COLLECTION
            <ArrowRight size={16} />
          </Link>
        </div>

      ) : (
        <div className="my-orders-list">
          {orders.map(order => {
            const status = String(order.status || 'Received')
              .trim()
              .toLowerCase();

            const isDelivered = status === 'delivered';
            const isCancelled = status === 'cancelled';

            const canCancel = [
              'received',
              'processing'
            ].includes(status);

            const isOnline = order.payment_method === 'Online';
            const requests = order.requests || [];

            return (
              <article
                className="my-order-card"
                key={order.id}
              >

                <div className="my-order-top">
                  <div>
                    <span className="eyebrow">
                      ORDER NUMBER
                    </span>

                    <h3>#{order.id}</h3>

                    <span className="muted">
                      Placed on {formatDate(order.created_at)}
                    </span>
                  </div>

                  <div className="my-order-status">
                    <span className="eyebrow">
                      ORDER STATUS
                    </span>

                    <strong>
                      {order.status || 'Received'}
                    </strong>
                  </div>
                </div>

                <OrderTracking
                  status={order.status || 'Received'}
                />

                <div className="my-order-items">
                  {order.items?.length ? (
                    order.items.map((item, index) => (
                      <div
                        className="my-order-item-wrapper"
                        key={item.id || `${order.id}-${index}`}
                      >
                        <div className="my-order-item">
                          <div>
                            <b>{item.product_name}</b>

                            <span className="muted">
                              Quantity: {item.quantity}
                            </span>

                            {item.size && (
                              <span className="muted">
                                Size: {item.size}
                              </span>
                            )}
                          </div>

                          <strong>
                            {money(item.subtotal)}
                          </strong>
                        </div>

                        {isDelivered && item.id && item.product_id && (
                          <ProductReviews
                            productId={item.product_id}
                            orderId={order.id}
                            itemId={item.id}
                            token={localStorage.getItem('fh-token') || ''}
                            onSubmitted={loadOrders}
                          />
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="muted">
                      Product details are not available for this order.
                    </p>
                  )}
                </div>

                <div className="my-order-payment">
                  <div className="my-order-payment-heading">
                    <CreditCard size={19} />
                    <h4>PAYMENT INFORMATION</h4>
                  </div>

                  <div className="my-order-payment-details">
                    <div>
                      <span className="muted">
                        Payment Method
                      </span>

                      <strong>
                        {isOnline
                          ? 'Online payment enquiry'
                          : 'Cash on Delivery'}
                      </strong>
                    </div>

                    <div>
                      <span className="muted">
                        Payment Status
                      </span>

                      <strong className={
                        order.payment_status === 'Received'
                          ? 'customer-payment-received'
                          : 'customer-payment-pending'
                      }>
                        {order.payment_status || 'Pending'}
                      </strong>
                    </div>
                  </div>

                  <p className="muted">
                    Payment status shows the latest status recorded by the administrator.
                  </p>
                </div>

                <OrderRequests
                  requests={requests}
                  orderId={order.id}
                />

                <div className="customer-order-actions">

                  <div className="order-action-block cancel-action">
                    <button
                      type="button"
                      className="outline-btn cancel-order-btn"
                      onClick={() => cancelOrder(order)}
                      disabled={
                        !canCancel ||
                        actionLoading === order.id
                      }
                    >
                      {actionLoading === order.id
                        ? 'PLEASE WAIT...'
                        : 'CANCEL ORDER'}
                    </button>

                    {!canCancel && !isCancelled && (
                      <small className="muted">
                        Cancellation is unavailable after shipping.
                      </small>
                    )}

                    {isCancelled && (
                      <small className="muted">
                        This order has already been cancelled.
                      </small>
                    )}
                  </div>

                  <div className="customer-order-secondary-actions">

                    <div className="order-action-block">
                      <button
                        type="button"
                        className="outline-btn"
                        onClick={() => openRequestModal(order, 'Return')}
                        disabled={!isDelivered}
                      >
                        <RotateCcw size={16} />
                        REQUEST RETURN
                      </button>

                      {!isDelivered && (
                        <small className="muted">
                          Available after delivery.
                        </small>
                      )}
                    </div>

                    <div className="order-action-block">
                      <button
                        type="button"
                        className="outline-btn"
                        onClick={() => openRequestModal(order, 'Exchange')}
                        disabled={!isDelivered}
                      >
                        <Repeat size={16} />
                        REQUEST EXCHANGE
                      </button>

                      {!isDelivered && (
                        <small className="muted">
                          Available after delivery.
                        </small>
                      )}
                    </div>

                  </div>
                </div>

                <div className="my-order-bottom">
                  <div>
                    <span className="muted">
                      Delivery address
                    </span>

                    <p>{order.address}</p>
                  </div>

                  <button
                    type="button"
                    className="outline-btn"
                    onClick={() => previewOrderEmail(order.id)}
                    disabled={previewingOrderId === order.id}
                  >
                    <Mail size={16} />

                    {previewingOrderId === order.id
                      ? 'OPENING PREVIEW...'
                      : 'PREVIEW ORDER EMAIL'}
                  </button>

                  <div className="my-order-total">
                    <span className="muted">
                      ORDER TOTAL
                    </span>

                    <strong>
                      {money(order.total)}
                    </strong>
                  </div>
                </div>

              </article>
            );
          })}
        </div>
      )}

      {selectedOrder && requestType && (
        <RequestModal
          order={selectedOrder}
          requestType={requestType}
          onClose={() => {
            if (!submittingRequest) {
              setSelectedOrder(null);
              setRequestType(null);
            }
          }}
          onSubmit={submitOrderRequest}
          submitting={submittingRequest}
        />
      )}

    </main>
  );
}
