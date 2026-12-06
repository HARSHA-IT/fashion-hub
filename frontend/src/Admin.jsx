
import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import axios from 'axios';

const API = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000'
).replace(/\/$/, '');

const emptyProduct = {
  name: '',
  category: 'Women',
  type: 'Upper Wear',
  description: '',
  price: '',
  image_url: '',
  stock: 0
};

// Product types available for each category.
// Add more types here whenever your store needs them.
const productTypes = {
  Men: [
    'Upper Wear',
    'Lower Wear',
    'Hoodies',
    'T-shirts',
    'Shirts',
    'Jeans/Trousers',
    'Other'
  ],
  Women: [
    'Upper Wear',
    'Lower Wear',
    'Dresses',
    'Hoodies',
    'Tops',
    'Jeans/Trousers',
    'Other'
  ]
};

const statuses = [
  'Received',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled'
];

const paymentStatuses = ['Pending', 'Received'];

function normalizeCategory(category) {
  const value = String(category || '').toLowerCase();

  if (value.includes('men') && !value.includes('women')) {
    return 'Men';
  }

  if (value.includes('women')) {
    return 'Women';
  }

  return 'Women';
}

// Convert older product type values into the new type names.
// This helps existing products display correctly when edited.
function normalizeProductType(type) {
  const value = String(type || '').trim().toLowerCase();

  const typeMap = {
    hoodie: 'Hoodies',
    hoodies: 'Hoodies',
    't-shirt': 'T-shirts',
    't shirts': 'T-shirts',
    't-shirts': 'T-shirts',
    shirt: 'Shirts',
    shirts: 'Shirts',
    dress: 'Dresses',
    dresses: 'Dresses',
    top: 'Tops',
    tops: 'Tops',
    jeans: 'Jeans/Trousers',
    trousers: 'Jeans/Trousers',
    shorts: 'Lower Wear',
    skirt: 'Lower Wear',
    jacket: 'Upper Wear',
    sweatshirt: 'Upper Wear'
  };

  return typeMap[value] || type || 'Upper Wear';
}

function getImageUrl(image) {
  if (!image) return '';

  if (
    image.startsWith('http://') ||
    image.startsWith('https://')
  ) {
    return image;
  }

  if (image.startsWith('/')) {
    return `${API}${image}`;
  }

  return image;
}

export default function Admin() {
  const token = localStorage.getItem('fh-token');
  const role = localStorage.getItem('fh-role');

  const headers = {
    Authorization: `Bearer ${token}`
  };

  const [stats, setStats] = useState({
    total_products: 0,
    total_orders: 0,
    total_customers: 0,
    total_sales: 0
  });

  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [orderRequests, setOrderRequests] = useState([]);

  const [section, setSection] = useState('overview');

  const [adminEmail, setAdminEmail] = useState(
    localStorage.getItem('fh-email') || ''
  );

  const [accountForm, setAccountForm] = useState({
    current_password: '',
    new_email: '',
    new_password: ''
  });

  const [savingAccount, setSavingAccount] = useState(false);

  const [form, setForm] = useState(emptyProduct);
  const [editingId, setEditingId] = useState(null);

  const [selectedImage, setSelectedImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [processingOrder, setProcessingOrder] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);

  useEffect(() => {
    if (!selectedImage) {
      setPreviewUrl('');
      return;
    }

    const objectUrl = URL.createObjectURL(selectedImage);
    setPreviewUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedImage]);

  // ==========================================
  // LOAD ADMIN DASHBOARD
  // ==========================================

  async function loadDashboard() {
    setLoading(true);

    try {
      const [
        statsRes,
        productsRes,
        ordersRes,
        requestsRes
      ] = await Promise.all([
        axios.get(`${API}/admin/stats`, { headers }),
        axios.get(`${API}/admin/products`, { headers }),
        axios.get(`${API}/admin/orders`, { headers }),
        axios.get(`${API}/admin/order-requests`, { headers })
      ]);

      setStats(statsRes.data);
      setProducts(productsRes.data);
      setOrders(ordersRes.data);
      setOrderRequests(requestsRes.data);

      setSelectedOrder(previous => {
        if (!previous) return null;

        return ordersRes.data.find(
          order => order.id === previous.id
        ) || null;
      });

    } catch (error) {
      console.error('Dashboard error:', error);

      setMessage(
        error.response?.data?.detail ||
        'Could not load dashboard. Please sign in again.'
      );

    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token && role === 'admin') {
      loadDashboard();
    } else {
      setLoading(false);
    }
  }, []);

  // ==========================================
  // ADMIN ACCOUNT SETTINGS
  // ==========================================

  const loadAdminAccount = async () => {
    setMessage('');

    try {
      const response = await axios.get(
        `${API}/admin/account`,
        { headers }
      );

      setAdminEmail(response.data.email || '');
      localStorage.setItem('fh-email', response.data.email || '');

    } catch (error) {
      setMessage(
        error.response?.data?.detail ||
        'Could not load admin account details.'
      );
    }
  };

  const saveAdminAccount = async event => {
    event.preventDefault();
    setMessage('');

    const newEmail = accountForm.new_email.trim();
    const newPassword = accountForm.new_password;

    if (!newEmail && !newPassword) {
      setMessage('Enter a new email address or a new password.');
      return;
    }

    setSavingAccount(true);

    try {
      const response = await axios.patch(
        `${API}/admin/account`,
        {
          current_password: accountForm.current_password,
          new_email: newEmail || null,
          new_password: newPassword || null
        },
        { headers }
      );

      // The backend returns a fresh token because old sessions
      // are invalidated whenever admin credentials change.
      localStorage.setItem('fh-token', response.data.access_token);
      localStorage.setItem('fh-role', response.data.role);
      localStorage.setItem('fh-email', response.data.email);
      localStorage.setItem('fh-name', response.data.name);

      setAdminEmail(response.data.email);
      setAccountForm({
        current_password: '',
        new_email: '',
        new_password: ''
      });

      setMessage(
        'Admin account updated successfully. Your new details are saved.'
      );

    } catch (error) {
      setMessage(
        error.response?.data?.detail ||
        'Could not update admin account.'
      );

    } finally {
      setSavingAccount(false);
    }
  };


  // ==========================================
  // PRODUCT FORM
  // ==========================================

  const changeForm = event => {
    const { name, value } = event.target;

    setForm(previous => {
      // When category changes, make sure the selected
      // product type is valid for the new category.
      if (name === 'category') {
        const availableTypes = productTypes[value];

        return {
          ...previous,
          category: value,
          type: availableTypes.includes(previous.type)
            ? previous.type
            : availableTypes[0]
        };
      }

      return {
        ...previous,
        [name]: value
      };
    });
  };

  const handleImageChange = event => {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!allowedTypes.includes(file.type)) {
      setMessage('Please select a JPG, PNG or WEBP image.');
      event.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage('Image size must be 5 MB or less.');
      event.target.value = '';
      return;
    }

    setMessage('');
    setSelectedImage(file);
  };

  const uploadImage = async () => {
    if (!selectedImage) return form.image_url;

    const imageData = new FormData();
    imageData.append('file', selectedImage);

    const response = await axios.post(
      `${API}/admin/upload-image`,
      imageData,
      { headers }
    );

    return response.data.image_url;
  };

  const resetProductForm = () => {
    setForm(emptyProduct);
    setEditingId(null);
    setSelectedImage(null);
    setPreviewUrl('');

    const imageInput = document.getElementById('product-image');

    if (imageInput) {
      imageInput.value = '';
    }
  };

  const saveProduct = async event => {
    event.preventDefault();

    setMessage('');
    setSaving(true);

    try {
      const imageUrl = await uploadImage();

      const productData = {
        ...form,
        category: normalizeCategory(form.category),
        price: Number(form.price),
        stock: Number(form.stock),
        image_url: imageUrl
      };

      if (editingId) {
        await axios.put(
          `${API}/admin/products/${editingId}`,
          productData,
          { headers }
        );

        setMessage('Product updated successfully.');

      } else {
        await axios.post(
          `${API}/admin/products`,
          productData,
          { headers }
        );

        setMessage('Product added successfully.');
      }

      resetProductForm();
      await loadDashboard();

    } catch (error) {
      console.error('Product save error:', error);

      setMessage(
        error.response?.data?.detail ||
        'Could not save product.'
      );

    } finally {
      setSaving(false);
    }
  };

  const editProduct = product => {
    const category = normalizeCategory(product.category);
    const normalizedType = normalizeProductType(product.type);

    // Preserve an older type value if it is not in the
    // new list, so the existing product can still be edited.
    const availableTypes = productTypes[category];

    const type = availableTypes.includes(normalizedType)
      ? normalizedType
      : normalizedType;

    setForm({
      name: product.name || '',
      category,
      type,
      description: product.description || '',
      price: product.price ?? '',
      image_url: product.image_url || '',
      stock: product.stock ?? 0
    });

    setSelectedImage(null);
    setEditingId(product.id);
    setSection('products');

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  const deleteProduct = async id => {
    if (!window.confirm('Are you sure you want to delete this product?')) {
      return;
    }

    try {
      await axios.delete(
        `${API}/admin/products/${id}`,
        { headers }
      );

      setMessage('Product deleted successfully.');
      await loadDashboard();

    } catch (error) {
      setMessage(
        error.response?.data?.detail ||
        'Could not delete product.'
      );
    }
  };

  // ==========================================
  // UPDATE ORDER STATUS
  // ==========================================

  const updateOrderStatus = async (id, status) => {
    setProcessingOrder(id);
    setMessage('');

    try {
      await axios.patch(
        `${API}/admin/orders/${id}/status`,
        { status },
        { headers }
      );

      setMessage(`Order #${id} status updated to ${status}.`);
      await loadDashboard();

    } catch (error) {
      setMessage(
        error.response?.data?.detail ||
        'Could not update order status.'
      );

    } finally {
      setProcessingOrder(null);
    }
  };

  // ==========================================
  // UPDATE PAYMENT STATUS RECORD
  // ==========================================

  const updatePaymentStatus = async (id, status) => {
    setProcessingOrder(id);
    setMessage('');

    try {
      await axios.patch(
        `${API}/admin/orders/${id}/payment-status`,
        { status },
        { headers }
      );

      setMessage(`Order #${id} payment status updated to ${status}.`);
      await loadDashboard();

    } catch (error) {
      setMessage(
        error.response?.data?.detail ||
        'Could not update payment status. Check the backend.'
      );

    } finally {
      setProcessingOrder(null);
    }
  };

  // ==========================================
  // ACCEPT OR REJECT RETURN / EXCHANGE
  // ==========================================

  const updateRequestStatus = async (requestId, status) => {
    setProcessingOrder(requestId);
    setMessage('');

    try {
      await axios.patch(
        `${API}/admin/order-requests/${requestId}/status`,
        { status },
        { headers }
      );

      setMessage(
        `Request #${requestId} has been ${status.toLowerCase()}.`
      );

      await loadDashboard();

    } catch (error) {
      console.error('Request update error:', error);

      setMessage(
        error.response?.data?.detail ||
        'Could not update customer request.'
      );

    } finally {
      setProcessingOrder(null);
    }
  };

  // ==========================================
  // FORMAT HELPERS
  // ==========================================

  const formatMoney = amount =>
    `₹${Number(amount || 0).toLocaleString('en-IN')}`;

  const formatDate = date => {
    if (!date) return 'Date not available';

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Date not available';
    }

    return parsedDate.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const paymentMethod = order =>
    order.payment_method === 'Online'
      ? 'Online Payment Enquiry'
      : order.payment_method === 'COD'
        ? 'Cash on Delivery'
        : 'Not available';

  const pendingRequests = orderRequests.filter(
    request => request.status === 'Pending'
  ).length;

  const cancellationOrders = orders.filter(
    order =>
      order.status === 'Cancelled' &&
      order.cancellation_reason
  );

  // ==========================================
  // ADMIN AUTHENTICATION
  // ==========================================

  if (!token || role !== 'admin') {
    return <Navigate to="/account" replace />;
  }

  if (loading) {
    return (
      <main className="admin-loading">
        Loading your dashboard...
      </main>
    );
  }

  // ==========================================
  // ADMIN PAGE
  // ==========================================

  return (
    <main className="admin-page">

      {/* SIDEBAR */}

      <aside className="admin-sidebar">

        <Link to="/" className="admin-logo">
          FASHION<span>HUB.</span>
        </Link>

        <p className="admin-label">ADMIN PANEL</p>

        <button
          className={section === 'overview' ? 'active' : ''}
          onClick={() => setSection('overview')}
        >
          Overview
        </button>

        <button
          className={section === 'products' ? 'active' : ''}
          onClick={() => setSection('products')}
        >
          Products
        </button>

        <button
          className={section === 'orders' ? 'active' : ''}
          onClick={() => setSection('orders')}
        >
          Orders
        </button>

        <button
          className={section === 'requests' ? 'active' : ''}
          onClick={() => setSection('requests')}
        >
          Requests

          {pendingRequests > 0 && (
            <span className="request-count">
              {pendingRequests}
            </span>
          )}
        </button>

        <button
          className={section === 'account' ? 'active' : ''}
          onClick={() => {
            setSection('account');
            loadAdminAccount();
          }}
        >
          Account Settings
        </button>

        <div className="admin-sidebar-bottom">

          <Link to="/">View Store ↗</Link>

          <button
            onClick={() => {
              localStorage.removeItem('fh-token');
              localStorage.removeItem('fh-role');
              localStorage.removeItem('fh-name');
              localStorage.removeItem('fh-email');
              window.location.href = '/account';
            }}
          >
            Sign out
          </button>

        </div>
      </aside>

      {/* MAIN CONTENT */}

      <section className="admin-content">

        <header className="admin-topbar">

          <div>
            <span className="eyebrow">
              FASHION HUB MANAGEMENT
            </span>

            <h1>
              {section === 'overview'
                ? 'Overview'
                : section === 'products'
                  ? 'Products'
                  : section === 'requests'
                    ? 'Customer Requests'
                    : section === 'account'
                      ? 'Account Settings'
                      : 'Orders'}
            </h1>
          </div>

          <span className="admin-user">
            Administrator
          </span>

        </header>

        {message && (
          <div className="admin-message">
            {message}
          </div>
        )}

        {/* ======================================
            ADMIN ACCOUNT SETTINGS
        ====================================== */}

        {section === 'account' && (
          <div className="admin-panel">
            <h2>Admin Account Settings</h2>

            <p className="admin-empty">
              Update the email address and password used to sign in to the
              Fashion Hub Admin Dashboard.
            </p>

            <p>
              <strong>Current admin email:</strong>{' '}
              {adminEmail || 'Loading...'}
            </p>

            <form
              className="admin-product-form"
              onSubmit={saveAdminAccount}
            >
              <label className="admin-wide">
                Current password
                <input
                  type="password"
                  value={accountForm.current_password}
                  onChange={event =>
                    setAccountForm(previous => ({
                      ...previous,
                      current_password: event.target.value
                    }))
                  }
                  autoComplete="current-password"
                  required
                />
              </label>

              <label>
                New email address
                <input
                  type="email"
                  value={accountForm.new_email}
                  onChange={event =>
                    setAccountForm(previous => ({
                      ...previous,
                      new_email: event.target.value
                    }))
                  }
                  placeholder="Leave blank to keep current email"
                  autoComplete="email"
                />
              </label>

              <label>
                New password
                <input
                  type="password"
                  value={accountForm.new_password}
                  onChange={event =>
                    setAccountForm(previous => ({
                      ...previous,
                      new_password: event.target.value
                    }))
                  }
                  placeholder="At least 8 characters"
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                />
              </label>

              <small className="admin-wide">
                Leave either new field blank if you do not want to change it.
                Your current password is required to confirm every change.
                After saving, other active admin sessions will need to sign in
                again.
              </small>

              <div className="admin-form-actions admin-wide">
                <button
                  className="admin-primary"
                  type="submit"
                  disabled={savingAccount}
                >
                  {savingAccount ? 'Saving...' : 'Save Account Changes'}
                </button>

                <button
                  className="admin-secondary"
                  type="button"
                  disabled={savingAccount}
                  onClick={() =>
                    setAccountForm({
                      current_password: '',
                      new_email: '',
                      new_password: ''
                    })
                  }
                >
                  Clear
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ======================================
            OVERVIEW
        ====================================== */}

        {section === 'overview' && (
          <>

            <div className="admin-stats">

              <div className="admin-stat">
                <span>Total Products</span>
                <strong>{stats.total_products}</strong>
                <small>Products in your store</small>
              </div>

              <div className="admin-stat">
                <span>Total Orders</span>
                <strong>{stats.total_orders}</strong>
                <small>Customer orders received</small>
              </div>

              <div className="admin-stat">
                <span>Total Customers</span>
                <strong>{stats.total_customers}</strong>
                <small>Registered customers</small>
              </div>

              <div className="admin-stat">
                <span>Recorded Order Value</span>
                <strong>
                  {formatMoney(
                    stats.total_order_value ?? stats.total_sales
                  )}
                </strong>
                <small>Total value of recorded orders</small>
              </div>

            </div>

            <div className="admin-panel">

              <div className="admin-panel-heading">
                <h2>Recent Orders</h2>

                <button onClick={() => setSection('orders')}>
                  View all →
                </button>
              </div>

              {orders.length === 0 ? (
                <p className="admin-empty">
                  No orders received yet.
                </p>
              ) : (
                <div className="admin-table-wrap">

                  <table className="admin-table">

                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Customer</th>
                        <th>Total</th>
                        <th>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {orders.slice(0, 5).map(order => (
                        <tr key={order.id}>
                          <td>#{order.id}</td>
                          <td>{order.customer_name}</td>
                          <td>{formatMoney(order.total)}</td>
                          <td>{order.status}</td>
                        </tr>
                      ))}
                    </tbody>

                  </table>

                </div>
              )}

            </div>

          </>
        )}

        {/* ======================================
            PRODUCTS
        ====================================== */}

        {section === 'products' && (
          <>

            <div className="admin-panel">

              <h2>
                {editingId ? 'Edit Product' : 'Add New Product'}
              </h2>

              <form
                className="admin-product-form"
                onSubmit={saveProduct}
              >

                <label>
                  Product name

                  <input
                    name="name"
                    value={form.name}
                    onChange={changeForm}
                    required
                  />
                </label>

                {/* CATEGORY: MEN OR WOMEN */}

                <label>
                  Category

                  <select
                    name="category"
                    value={form.category}
                    onChange={changeForm}
                    required
                  >
                    <option value="Men">Men</option>
                    <option value="Women">Women</option>
                  </select>
                </label>

                {/* PRODUCT TYPE CHANGES WITH CATEGORY */}

                <label>
                  Product Type

                  <select
                    name="type"
                    value={form.type}
                    onChange={changeForm}
                    required
                  >
                    {productTypes[form.category].map(type => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}

                    {/* Keep an older product type selectable
                        when editing a legacy product. */}
                    {!productTypes[form.category].includes(form.type) && (
                      <option value={form.type}>
                        {form.type}
                      </option>
                    )}
                  </select>
                </label>

                <label>
                  Price (₹)

                  <input
                    type="number"
                    name="price"
                    min="0.01"
                    step="0.01"
                    value={form.price}
                    onChange={changeForm}
                    required
                  />
                </label>

                <label>
                  Stock quantity

                  <input
                    type="number"
                    name="stock"
                    min="0"
                    value={form.stock}
                    onChange={changeForm}
                    required
                  />
                </label>

                <div className="admin-wide admin-image-upload">

                  <label htmlFor="product-image">
                    Product Image
                  </label>

                  <input
                    id="product-image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                  />

                  <small>
                    JPG, PNG or WEBP. Maximum size: 5 MB.
                  </small>

                  {(previewUrl || form.image_url) && (
                    <div className="admin-image-preview">

                      <img
                        src={
                          previewUrl ||
                          getImageUrl(form.image_url)
                        }
                        alt="Product preview"
                        style={{
                          width: '160px',
                          height: '180px',
                          objectFit: 'cover',
                          borderRadius: '10px',
                          marginTop: '12px'
                        }}
                      />

                      <p>
                        {selectedImage
                          ? 'New image selected'
                          : 'Current product image'}
                      </p>

                    </div>
                  )}

                </div>

                <label className="admin-wide">
                  Description

                  <textarea
                    name="description"
                    value={form.description}
                    onChange={changeForm}
                  />
                </label>

                <div className="admin-form-actions admin-wide">

                  <button
                    className="admin-primary"
                    type="submit"
                    disabled={saving}
                  >
                    {saving
                      ? 'Saving...'
                      : editingId
                        ? 'Update Product'
                        : 'Add Product'}
                  </button>

                  {editingId && (
                    <button
                      type="button"
                      className="admin-secondary"
                      disabled={saving}
                      onClick={resetProductForm}
                    >
                      Cancel
                    </button>
                  )}

                </div>

              </form>

            </div>

            <div className="admin-panel">

              <h2>All Products ({products.length})</h2>

              <div className="admin-table-wrap">

                <table className="admin-table">

                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th>Product Type</th>
                      <th>Price</th>
                      <th>Stock</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {products.map(product => (
                      <tr key={product.id}>

                        <td>{product.name}</td>
                        <td>{normalizeCategory(product.category)}</td>
                        <td>{normalizeProductType(product.type)}</td>
                        <td>{formatMoney(product.price)}</td>
                        <td>{product.stock}</td>

                        <td>
                          <div className="admin-actions">

                            <button
                              onClick={() => editProduct(product)}
                            >
                              Edit
                            </button>

                            <button
                              className="delete-action"
                              onClick={() => deleteProduct(product.id)}
                            >
                              Delete
                            </button>

                          </div>
                        </td>

                      </tr>
                    ))}
                  </tbody>

                </table>

              </div>

            </div>

          </>
        )}

        {/* ======================================
            ORDERS
        ====================================== */}

        {section === 'orders' && (
          <div className="admin-panel">

            <h2>Customer Orders ({orders.length})</h2>

            {orders.length === 0 ? (
              <p className="admin-empty">
                No orders received yet.
              </p>
            ) : (
              <div className="admin-table-wrap">

                <table className="admin-table">

                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Customer</th>
                      <th>Email</th>
                      <th>Total</th>
                      <th>Payment Method</th>
                      <th>Payment Status</th>
                      <th>Order Status</th>
                      <th>Update Status</th>
                      <th>Details</th>
                    </tr>
                  </thead>

                  <tbody>
                    {orders.map(order => (
                      <tr key={order.id}>

                        <td>#{order.id}</td>
                        <td>{order.customer_name}</td>
                        <td>{order.email}</td>
                        <td>{formatMoney(order.total)}</td>

                        <td>
                          <strong>
                            {paymentMethod(order)}
                          </strong>
                        </td>

                        <td>
                          <select
                            value={order.payment_status || 'Pending'}
                            disabled={processingOrder === order.id}
                            onChange={event =>
                              updatePaymentStatus(
                                order.id,
                                event.target.value
                              )
                            }
                          >
                            {paymentStatuses.map(status => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td>{order.status}</td>

                        <td>
                          <select
                            value={order.status}
                            disabled={
                              order.status === 'Delivered' ||
                              order.status === 'Cancelled' ||
                              processingOrder === order.id
                            }
                            onChange={event =>
                              updateOrderStatus(
                                order.id,
                                event.target.value
                              )
                            }
                          >
                            <option value={order.status}>
                              {order.status}
                            </option>

                            {statuses
                              .filter(status => status !== order.status)
                              .map(status => (
                                <option key={status} value={status}>
                                  {status}
                                </option>
                              ))}
                          </select>
                        </td>

                        <td>
                          <button
                            className="admin-view-button"
                            onClick={() => setSelectedOrder(order)}
                          >
                            View Details
                          </button>
                        </td>

                      </tr>
                    ))}
                  </tbody>

                </table>

              </div>
            )}

          </div>
        )}

        {/* ======================================
            CUSTOMER REQUESTS
        ====================================== */}

        {section === 'requests' && (
          <>

            <div className="admin-panel">

              <h2>Customer Requests</h2>

              <p className="admin-empty">
                View and manage customer cancellations, returns and exchanges.
              </p>

              <div className="admin-stats">

                <div className="admin-stat">
                  <span>Pending Requests</span>
                  <strong>{pendingRequests}</strong>
                  <small>Waiting for admin review</small>
                </div>

                <div className="admin-stat">
                  <span>Accepted Requests</span>
                  <strong>
                    {orderRequests.filter(
                      request => request.status === 'Approved'
                    ).length}
                  </strong>
                  <small>Approved requests</small>
                </div>

                <div className="admin-stat">
                  <span>Rejected Requests</span>
                  <strong>
                    {orderRequests.filter(
                      request => request.status === 'Rejected'
                    ).length}
                  </strong>
                  <small>Rejected requests</small>
                </div>

                <div className="admin-stat">
                  <span>Customer Cancellations</span>
                  <strong>{cancellationOrders.length}</strong>
                  <small>Cancelled orders recorded</small>
                </div>

              </div>

            </div>

            {/* RETURN AND EXCHANGE */}

            <div className="admin-panel">

              <h2>Return & Exchange Requests</h2>

              {orderRequests.length === 0 ? (
                <p className="admin-empty">
                  No return or exchange requests received yet.
                </p>
              ) : (
                <div className="admin-table-wrap">

                  <table className="admin-table">

                    <thead>
                      <tr>
                        <th>Request ID</th>
                        <th>Order</th>
                        <th>Customer</th>
                        <th>Type</th>
                        <th>Reason</th>
                        <th>Details</th>
                        <th>Date</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {orderRequests.map(request => (
                        <tr key={request.id}>

                          <td>#{request.id}</td>

                          <td>#{request.order_id}</td>

                          <td>
                            <strong>
                              {request.customer_name || 'Customer'}
                            </strong>
                            <br />
                            <small>
                              {request.customer_email}
                            </small>
                          </td>

                          <td>{request.request_type}</td>

                          <td>{request.reason}</td>

                          <td>
                            {request.details || 'No extra details'}
                          </td>

                          <td>
                            {formatDate(request.created_at)}
                          </td>

                          <td>
                            <strong>{request.status}</strong>
                          </td>

                          <td>
                            {request.status === 'Pending' ? (
                              <div className="admin-actions">

                                <button
                                  disabled={
                                    processingOrder === request.id
                                  }
                                  onClick={() =>
                                    updateRequestStatus(
                                      request.id,
                                      'Approved'
                                    )
                                  }
                                >
                                  {processingOrder === request.id
                                    ? 'Please wait...'
                                    : 'Accept'}
                                </button>

                                <button
                                  className="delete-action"
                                  disabled={
                                    processingOrder === request.id
                                  }
                                  onClick={() => {
                                    if (
                                      window.confirm(
                                        'Are you sure you want to reject this request?'
                                      )
                                    ) {
                                      updateRequestStatus(
                                        request.id,
                                        'Rejected'
                                      );
                                    }
                                  }}
                                >
                                  Reject
                                </button>

                              </div>
                            ) : (
                              <span>Action completed</span>
                            )}
                          </td>

                        </tr>
                      ))}
                    </tbody>

                  </table>

                </div>
              )}

            </div>

            {/* CUSTOMER CANCELLATIONS */}

            <div className="admin-panel">

              <h2>Customer Cancellation Requests</h2>

              {cancellationOrders.length === 0 ? (
                <p className="admin-empty">
                  No customer cancellations recorded yet.
                </p>
              ) : (
                <div className="admin-table-wrap">

                  <table className="admin-table">

                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Customer</th>
                        <th>Email</th>
                        <th>Cancellation Reason</th>
                        <th>Order Date</th>
                        <th>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {cancellationOrders.map(order => (
                        <tr key={order.id}>

                          <td>#{order.id}</td>
                          <td>{order.customer_name}</td>
                          <td>{order.email}</td>
                          <td>{order.cancellation_reason}</td>
                          <td>{formatDate(order.created_at)}</td>
                          <td>
                            <strong>Cancelled</strong>
                          </td>

                        </tr>
                      ))}
                    </tbody>

                  </table>

                </div>
              )}

              <small>
                Customer cancellations are recorded immediately by the
                existing cancellation process.
              </small>

            </div>

          </>
        )}

      </section>

      {/* ======================================
          ORDER DETAILS POPUP
      ====================================== */}

      {selectedOrder && (
        <div className="order-modal-overlay">

          <div
            className="order-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-modal-title"
          >

            <div className="order-modal-header">

              <div>
                <span className="eyebrow">
                  FASHION HUB
                </span>

                <h2 id="order-modal-title">
                  Order #{selectedOrder.id}
                </h2>
              </div>

              <button
                className="order-modal-close"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
              >
                ×
              </button>

            </div>

            <div className="order-modal-body">

              <div className="order-detail-grid">

                <div>
                  <span>Customer name</span>
                  <strong>
                    {selectedOrder.customer_name || 'Not provided'}
                  </strong>
                </div>

                <div>
                  <span>Email address</span>
                  <strong>
                    {selectedOrder.email || 'Not provided'}
                  </strong>
                </div>

                <div>
                  <span>Phone number</span>
                  <strong>
                    {selectedOrder.phone || 'Not provided'}
                  </strong>
                </div>

                <div>
                  <span>Order date</span>
                  <strong>
                    {formatDate(selectedOrder.created_at)}
                  </strong>
                </div>

                <div className="order-address">
                  <span>Delivery address</span>
                  <strong>
                    {selectedOrder.address || 'Not provided'}
                  </strong>
                </div>

              </div>

              <div className="order-items-section">

                <h3>Payment Information</h3>

                <div className="order-detail-grid">

                  <div>
                    <span>Payment Method</span>
                    <strong>
                      {paymentMethod(selectedOrder)}
                    </strong>
                  </div>

                  <div>
                    <span>Payment Status</span>
                    <strong>
                      {selectedOrder.payment_status || 'Pending'}
                    </strong>
                  </div>

                </div>

                <small>
                  This status is an administrator-entered order record.
                </small>

              </div>

              <div className="order-items-section">

                <h3>Purchased Products</h3>

                {selectedOrder.items?.length ? (
                  <div className="admin-table-wrap">

                    <table className="admin-table order-items-table">

                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>Price</th>
                          <th>Quantity</th>
                          <th>Subtotal</th>
                        </tr>
                      </thead>

                      <tbody>
                        {selectedOrder.items.map((item, index) => (
                          <tr key={item.id || index}>

                            <td>
                              {item.product_name || 'Product'}
                            </td>

                            <td>
                              {formatMoney(item.unit_price)}
                            </td>

                            <td>{item.quantity}</td>

                            <td>
                              {formatMoney(
                                item.subtotal ??
                                Number(item.unit_price || 0) *
                                Number(item.quantity || 0)
                              )}
                            </td>

                          </tr>
                        ))}
                      </tbody>

                    </table>

                  </div>
                ) : (
                  <p className="admin-empty">
                    Product details are not available for this order.
                  </p>
                )}

              </div>

              <div className="order-modal-total">
                <span>Total Amount</span>
                <strong>
                  {formatMoney(selectedOrder.total)}
                </strong>
              </div>

              <div className="order-modal-status">

                <span>Order status</span>

                <select
                  value={selectedOrder.status}
                  disabled={
                    selectedOrder.status === 'Delivered' ||
                    selectedOrder.status === 'Cancelled' ||
                    processingOrder === selectedOrder.id
                  }
                  onChange={event =>
                    updateOrderStatus(
                      selectedOrder.id,
                      event.target.value
                    )
                  }
                >

                  <option value={selectedOrder.status}>
                    {selectedOrder.status}
                  </option>

                  {statuses
                    .filter(status => status !== selectedOrder.status)
                    .map(status => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}

                </select>

              </div>

              <div className="order-modal-status">

                <span>Payment status</span>

                <select
                  value={selectedOrder.payment_status || 'Pending'}
                  disabled={processingOrder === selectedOrder.id}
                  onChange={event =>
                    updatePaymentStatus(
                      selectedOrder.id,
                      event.target.value
                    )
                  }
                >

                  {paymentStatuses.map(status => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}

                </select>

              </div>

            </div>

            <div className="order-modal-footer">

              <button
                className="admin-primary"
                onClick={() => setSelectedOrder(null)}
              >
                Close Details
              </button>

            </div>

          </div>

        </div>
      )}

    </main>
  );
}
