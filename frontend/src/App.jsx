
import React, { useEffect, useMemo, useState } from 'react';

import {
  Link,
  Route,
  Routes,
  Navigate,
  useNavigate,
  useLocation
} from 'react-router-dom';

import {
  Heart,
  ShoppingBag,
  Search,
  Menu,
  X,
  ArrowRight,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  LogOut,
  ArrowLeft,
  MessageCircle
} from 'lucide-react';

import axios from 'axios';

import { products as sampleProducts, money } from './data';
import Admin from './Admin';
import MyOrders from './MyOrders';
import ProductReviews from './ProductReviews';

const API = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000'
).replace(/\/$/, '');

const WHATSAPP_NUMBER = '919619171715';
const SHOP_PRODUCT_TYPES = {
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

function normalizeCategory(category) {
  const value = String(category || '').toLowerCase();

  if (value.includes('women')) return 'Women';
  if (value.includes('men')) return 'Men';

  return 'Women';
}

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

// ==========================================
// LOCAL STORAGE HELPERS
// ==========================================

const read = key => {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return [];
  }
};

const save = (key, value) => {
  localStorage.setItem(key, JSON.stringify(value));
};


// ==========================================
// NORMALIZE PRODUCTS
// ==========================================

function normalizeProduct(item) {
  const fallback = sampleProducts.find(
    p => String(p.id) === String(item.id)
  );

  let sizes = item.sizes || fallback?.sizes || ['S', 'M', 'L', 'XL'];

  if (typeof sizes === 'string') {
    try {
      sizes = JSON.parse(sizes);
    } catch {
      sizes = sizes.split(',').map(s => s.trim());
    }
  }

  const rawImage =
    item.image ||
    item.image_url ||
    item.imageUrl ||
    item.image_path ||
    '';

  const image = rawImage
    ? rawImage.startsWith('/')
      ? `${API}${rawImage}`
      : rawImage
    : fallback?.image ||
    'https://placehold.co/600x800?text=Fashion+Hub';

  return {
    id: item.id,
    name: item.name || item.title || fallback?.name || 'Fashion Item',
    category: normalizeCategory(
      item.category || fallback?.category || 'Women'
    ),
    type: normalizeProductType(
      item.type || item.subcategory || fallback?.type || 'Upper Wear'
    ),
    price: Number(item.price ?? fallback?.price ?? 0),
    oldPrice: Number(
      item.old_price ??
      item.oldPrice ??
      fallback?.oldPrice ??
      item.price ??
      0
    ),
    image,
    tag: item.tag || fallback?.tag || 'NEW',
    color: item.color || fallback?.color || 'Classic',
    sizes: Array.isArray(sizes) ? sizes : ['S', 'M', 'L', 'XL']
  };
}


// ==========================================
// BACK BUTTON
// ==========================================

function BackButton() {
  const navigate = useNavigate();
  const location = useLocation();

  const goBack = () => {
    const path = location.pathname;

    if (path.startsWith('/product/')) {
      navigate('/shop');
    } else if (path === '/checkout') {
      navigate('/cart');
    } else {
      navigate('/');
    }
  };

  return (
    <button
      type="button"
      onClick={goBack}
      className="heading-back"
      title="Go back"
      aria-label="Go back"
    >
      <ArrowLeft size={17} />
    </button>
  );
}


// ==========================================
// HEADER
// ==========================================

function Header({ wishCount, cartCount, onLogout }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="header">
      <div className="topline">
        COMPLIMENTARY SHIPPING ON ORDERS ABOVE ₹1,999
      </div>

      <nav className="nav wrap">
        <button
          className="icon-btn mobile-menu"
          onClick={() => setOpen(!open)}
          aria-label="Menu"
        >
          {open ? <X /> : <Menu />}
        </button>

        <Link className="logo" to="/">
          FASHION<span>HUB.</span>
        </Link>

        <div className={`navlinks ${open ? 'show' : ''}`}>
          <Link onClick={() => setOpen(false)} to="/shop">
            NEW ARRIVALS
          </Link>

          <Link
            onClick={() => setOpen(false)}
            to="/shop?category=Women"
          >
            WOMEN
          </Link>

          <Link
            onClick={() => setOpen(false)}
            to="/shop?category=Men"
          >
            MEN
          </Link>

          <Link onClick={() => setOpen(false)} to="/my-orders">
            MY ORDERS
          </Link>

          <Link onClick={() => setOpen(false)} to="/about">
            OUR STORY
          </Link>
        </div>

        <div className="nav-actions">
          <Link
            className="icon-btn count-wrap"
            to="/wishlist"
            aria-label="Wishlist"
          >
            <Heart />
            <i>{wishCount}</i>
          </Link>

          <Link
            className="icon-btn count-wrap"
            to="/cart"
            aria-label="Cart"
          >
            <ShoppingBag />
            <i>{cartCount}</i>
          </Link>

          <button
            type="button"
            className="logout-button"
            onClick={onLogout}
            aria-label="Logout"
            title="Logout"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '7px',
              padding: '8px 12px',
              border: '1px solid currentColor',
              borderRadius: '4px',
              background: 'transparent',
              color: 'inherit',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 700,
              letterSpacing: '0.04em'
            }}
          >
            <LogOut size={17} />
            LOGOUT
          </button>
        </div>
      </nav>
    </header>
  );
}


// ==========================================
// FOOTER
// ==========================================

function Footer() {
  return (
    <footer id="story">
      <div className="wrap footer-grid">
        <div>
          <Link className="logo light" to="/">
            FASHION<span>HUB.</span>
          </Link>

          <p>
            Thoughtful essentials. Effortless everyday style.
          </p>
        </div>

        <div>
          <b>EXPLORE</b>
          <Link to="/shop">Shop all</Link>
          <Link to="/shop?category=Women">Women</Link>
          <Link to="/shop?category=Men">Men</Link>
        </div>

        <div>
          <b>HELP</b>
          <Link to="/contact">Contact us</Link>
          <Link to="/about">Our story</Link>
          <Link to="/my-orders">My orders</Link>
          <span>Size guide</span>
        </div>

        <div>
          <b>STAY IN THE LOOP</b>
          <p>New drops, styling notes and more.</p>

          <form
            className="subscribe"
            onSubmit={e => {
              e.preventDefault();
              alert('Thanks for subscribing!');
            }}
          >
            <input
              type="email"
              placeholder="Your email address"
              required
            />

            <button aria-label="Subscribe">
              <ArrowRight />
            </button>
          </form>
        </div>
      </div>

      <div className="wrap copyright">
        © 2026 FASHION HUB. DEMO STORE.
      </div>
    </footer>
  );
}


// ==========================================
// PRODUCT CARD
// ==========================================

function ProductCard({ p, wish, onWish, onAdd }) {
  return (
    <article className="product-card">
      <div className="product-image">
        <Link to={`/product/${p.id}`}>
          <img src={p.image} alt={p.name} />
        </Link>

        <span className="tag">{p.tag}</span>

        <button
          className={`wish ${wish ? 'active' : ''}`}
          onClick={() => onWish(p.id)}
          aria-label="Toggle wishlist"
        >
          <Heart fill={wish ? 'currentColor' : 'none'} />
        </button>

        <button className="quick-add" onClick={() => onAdd(p)}>
          ADD TO BAG <Plus size={15} />
        </button>
      </div>

      <div className="product-meta">
        <div>
          <span className="muted">
            {p.category} · {p.type}
          </span>

          <Link to={`/product/${p.id}`} className="product-name">
            {p.name}
          </Link>
        </div>

        <b>{money(p.price)}</b>
      </div>

      <div className="swatch-line">
        <span className="swatch"></span>
        <small>{p.color}</small>
      </div>
    </article>
  );
}


// ==========================================
// HOME PAGE
// ==========================================

function Home({ products, wishlist, onWish, onAdd }) {
  return (
    <>
      <section className="hero">
        <img
          src="https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1800"
          alt="Fashion collection"
        />

        <div className="hero-shade"></div>

        <div className="hero-copy">
          <span className="eyebrow">
            THE EVERYDAY EDIT · 2026
          </span>

          <h1>
            Wear your<br />
            <em>own story.</em>
          </h1>

          <p>
            Considered pieces for wherever life takes you.
          </p>

          <Link className="btn btn-light" to="/shop">
            SHOP THE COLLECTION <ArrowRight size={17} />
          </Link>
        </div>

        <div className="hero-index">
          01 / NEW SEASON
        </div>
      </section>

      <section className="wrap section">
        <div className="section-head">
          <div>
            <span className="eyebrow">CURATED FOR YOU</span>
            <h2>Find your <em>everyday.</em></h2>
          </div>

          <Link className="text-link" to="/shop">
            VIEW ALL <ArrowRight size={16} />
          </Link>
        </div>

        <div className="category-banners">
          <Link to="/shop?category=Women" className="category-tile">
            <img
              src="https://images.unsplash.com/photo-1485968579580-b6d095142e6e?w=1000"
              alt="Women's collection"
            />
            <span>
              THE WOMEN'S EDIT <ArrowRight />
            </span>
          </Link>

          <Link to="/shop?category=Men" className="category-tile">
            <img
              src="https://images.unsplash.com/photo-1516257984-b1b4d707412e?w=1000"
              alt="Men's collection"
            />
            <span>
              THE MEN'S EDIT <ArrowRight />
            </span>
          </Link>
        </div>
      </section>

      <section className="section soft">
        <div className="wrap">
          <div className="section-head">
            <div>
              <span className="eyebrow">
                THE PIECES EVERYONE LOVES
              </span>
              <h2>Current <em>favourites.</em></h2>
            </div>

            <Link className="text-link" to="/shop">
              SHOP ALL <ArrowRight size={16} />
            </Link>
          </div>

          <div className="product-grid">
            {products.slice(0, 4).map(p => (
              <ProductCard
                key={p.id}
                p={p}
                wish={wishlist.includes(p.id)}
                onWish={onWish}
                onAdd={onAdd}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="manifesto wrap">
        <span className="eyebrow">LESS, BUT BETTER</span>

        <h2>
          Good style is<br />
          <em>never complicated.</em>
        </h2>

        <p>
          Versatile silhouettes, easy textures and pieces
          you'll reach for again and again.
        </p>

        <Link to="/shop" className="text-link">
          DISCOVER FASHION HUB <ArrowRight size={16} />
        </Link>
      </section>
    </>
  );
}


// ==========================================
// SHOP PAGE
// ==========================================


function Shop({ products, wishlist, onWish, onAdd }) {
  const location = useLocation();

  const [category, setCategory] = useState('All');
  const [selectedType, setSelectedType] = useState('All Types');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('featured');
  const [size, setSize] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const requestedCategory = params.get('category');

    if (
      requestedCategory &&
      ['Men', 'Women'].includes(requestedCategory)
    ) {
      setCategory(requestedCategory);
    } else {
      setCategory('All');
    }

    setSelectedType('All Types');
  }, [location.search]);

  const availableTypes = category === 'All'
    ? [...new Set([
        ...SHOP_PRODUCT_TYPES.Men,
        ...SHOP_PRODUCT_TYPES.Women
      ])]
    : SHOP_PRODUCT_TYPES[category] || [];

  useEffect(() => {
    if (
      selectedType !== 'All Types' &&
      !availableTypes.includes(selectedType)
    ) {
      setSelectedType('All Types');
    }
  }, [category]);

  const filtered = useMemo(() => {
    return products
      .filter(p => {
        const productCategory = normalizeCategory(p.category);
        const productType = normalizeProductType(p.type);

        const matchesCategory =
          category === 'All' ||
          productCategory === category;

        const matchesType =
          selectedType === 'All Types' ||
          productType === selectedType;

        const searchText = [
          p.name,
          productCategory,
          productType
        ].join(' ').toLowerCase();

        const matchesSearch =
          searchText.includes(query.trim().toLowerCase());

        const matchesSize =
          !size || p.sizes?.includes(size);

        const matchesMin =
          minPrice === '' ||
          p.price >= Number(minPrice);

        const matchesMax =
          maxPrice === '' ||
          p.price <= Number(maxPrice);

        return (
          matchesCategory &&
          matchesType &&
          matchesSearch &&
          matchesSize &&
          matchesMin &&
          matchesMax
        );
      })
      .sort((a, b) =>
        sort === 'low'
          ? a.price - b.price
          : sort === 'high'
            ? b.price - a.price
            : 0
      );
  }, [
    products,
    category,
    selectedType,
    query,
    sort,
    size,
    minPrice,
    maxPrice
  ]);

  const changeCategory = value => {
    setCategory(value);
    setSelectedType('All Types');
  };

  const clearFilters = () => {
    setCategory('All');
    setSelectedType('All Types');
    setQuery('');
    setSort('featured');
    setSize('');
    setMinPrice('');
    setMaxPrice('');
  };

  return (
    <main className="wrap page">
      <div className="breadcrumbs">HOME / SHOP</div>

      <div className="page-title">
        <div>
          <span className="eyebrow">MADE FOR EVERY DAY</span>

          <h1 className="heading-with-back">
            <BackButton />
            Shop <em>all.</em>
          </h1>
        </div>

        <span className="muted">
          {filtered.length} PIECES
        </span>
      </div>

      <div className="shop-tools">
        <div className="filters">
          {['All', 'Women', 'Men'].map(c => (
            <button
              key={c}
              type="button"
              className={category === c ? 'selected' : ''}
              onClick={() => changeCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="tool-right">
          <label className="searchbox">
            <Search size={17} />

            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search pieces"
            />
          </label>

          <select
            value={sort}
            onChange={e => setSort(e.target.value)}
          >
            <option value="featured">Featured</option>
            <option value="low">Price: low to high</option>
            <option value="high">Price: high to low</option>
          </select>
        </div>
      </div>

      <div className="fh-extra-filters">

        <div className="fh-filter-field">
          <label>PRODUCT TYPE</label>

          <select
            value={selectedType}
            onChange={e => setSelectedType(e.target.value)}
          >
            <option value="All Types">All Types</option>

            {availableTypes.map(type => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        <div className="fh-filter-field">
          <label>SELECT SIZE</label>

          <select
            value={size}
            onChange={e => setSize(e.target.value)}
          >
            <option value="">All sizes</option>

            {['S', 'M', 'L', 'XL'].map(s => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="fh-filter-field">
          <label>MINIMUM PRICE (₹)</label>

          <input
            type="number"
            min="0"
            placeholder="Minimum"
            value={minPrice}
            onChange={e => setMinPrice(e.target.value)}
          />
        </div>

        <div className="fh-filter-field">
          <label>MAXIMUM PRICE (₹)</label>

          <input
            type="number"
            min="0"
            placeholder="Maximum"
            value={maxPrice}
            onChange={e => setMaxPrice(e.target.value)}
          />
        </div>

        <button
          type="button"
          className="fh-clear-filters"
          onClick={clearFilters}
        >
          CLEAR FILTERS
        </button>
      </div>

      {filtered.length ? (
        <div className="product-grid">
          {filtered.map(p => (
            <ProductCard
              key={p.id}
              p={p}
              wish={wishlist.includes(p.id)}
              onWish={onWish}
              onAdd={onAdd}
            />
          ))}
        </div>
      ) : (
        <div className="empty">
          No pieces found. Try changing your filters.

          <button
            className="btn btn-dark"
            onClick={clearFilters}
          >
            CLEAR FILTERS
          </button>
        </div>
      )}
    </main>
  );
}



// ==========================================
// PRODUCT DETAILS PAGE
// ==========================================

function Product({ products, wishlist, onWish, onAdd }) {
  const id = window.location.pathname.split('/').pop();

  const p = products.find(
    x => String(x.id) === String(id)
  );

  const [size, setSize] = useState('');

  const contactOnWhatsApp = () => {
    const message =
      `Hello! I would like more information about this Fashion Hub product:\n\n` +
      `Product: ${p.name}\n` +
      `Price: ${money(p.price)}\n` +
      `Category: ${p.category}\n` +
      `Please share more details.`;

    const whatsappURL =
      `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

    window.open(whatsappURL, '_blank', 'noopener,noreferrer');
  };

  if (!p) {
    return (
      <main className="page wrap empty">
        Product not found.
        <Link to="/shop">Back to shop</Link>
      </main>
    );
  }

  return (
    <>
      <main className="wrap page detail">
        <div className="detail-image">
          <img src={p.image} alt={p.name} />
        </div>

        <div className="detail-info">
          <div className="breadcrumbs">
            HOME / {p.category.toUpperCase()} / {p.name.toUpperCase()}
          </div>

          <span className="eyebrow">
            {p.category} · {p.type}
          </span>

          <h1>{p.name}</h1>

          <div className="detail-price">
            {money(p.price)}
            <del>{money(p.oldPrice)}</del>
          </div>

          <p className="muted">
            An easy-to-style essential, designed for comfort
            and made to fit effortlessly into your everyday wardrobe.
          </p>

          <div className="option-label">
            SELECT SIZE
            <Link to="/size-guide">SIZE GUIDE</Link>
          </div>

          <div className="sizes">
            {p.sizes.map(s => (
              <button
                className={size === s ? 'chosen' : ''}
                onClick={() => setSize(s)}
                key={s}
              >
                {s}
              </button>
            ))}
          </div>

          <button
            className="btn btn-dark full"
            onClick={() =>
              size
                ? onAdd(p, size)
                : alert('Please select a size first')
            }
          >
            ADD TO BAG <ShoppingBag size={17} />
          </button>

          <button
            className="outline-btn full"
            onClick={() => onWish(p.id)}
          >
            <Heart size={17} />
            {wishlist.includes(p.id)
              ? 'REMOVE FROM WISHLIST'
              : 'ADD TO WISHLIST'}
          </button>

          <button
            type="button"
            className="btn full"
            onClick={contactOnWhatsApp}
            style={{
              backgroundColor: '#25D366',
              color: '#ffffff',
              marginTop: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              border: 'none',
              cursor: 'pointer'
            }}
          >
            <MessageCircle size={19} />
            ASK FOR MORE INFORMATION ON WHATSAPP
          </button>

          <div className="detail-note">
            ✓ Secure checkout &nbsp; · &nbsp; Easy returns*
            <br />
            *Store policies to be configured before launch.
          </div>
        </div>
      </main>

      <section className="wrap page" aria-label="Customer reviews">
        <ProductReviews productId={p.id} />
      </section>
    </>
  );
}

function About() {
  return (
    <main className="fh-about-page">
      <section className="fh-about-hero">
        <div className="fh-about-hero-content">
          <span className="eyebrow">OUR STORY</span>
          <h1>Style that feels <em>like you.</em></h1>
          <p>Thoughtful essentials. Effortless everyday style.</p>
        </div>
      </section>

      <section className="fh-about-story wrap">
        <div className="fh-about-story-image">
          <img
            src="https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1000"
            alt="Fashion Hub collection"
          />
        </div>

        <div className="fh-about-story-text">
          <span className="eyebrow">WHO WE ARE</span>
          <h2>Fashion for your <em>everyday life.</em></h2>
          <p>
            Fashion Hub is about making everyday dressing simple,
            comfortable and confident.
          </p>
          <p>
            We believe great style does not need to be complicated.
            Our collection focuses on versatile pieces that fit
            naturally into your everyday wardrobe.
          </p>
          <Link to="/shop" className="btn btn-dark">
            EXPLORE OUR COLLECTION
          </Link>
        </div>
      </section>

      <section className="fh-about-philosophy">
        <span className="eyebrow">OUR PHILOSOPHY</span>
        <h2>Less, but <em>better.</em></h2>
        <p>
          We believe in thoughtful choices, comfortable styles
          and clothing you can enjoy wearing again and again.
        </p>
      </section>

      <section className="fh-about-values wrap">
        <div className="fh-about-heading">
          <span className="eyebrow">WHAT MATTERS TO US</span>
          <h2>The Fashion Hub <em>promise.</em></h2>
        </div>

        <div className="fh-values-grid">
          <article>
            <span>01</span>
            <h3>EVERYDAY COMFORT</h3>
            <p>Styles designed to fit into your everyday routine.</p>
          </article>
          <article>
            <span>02</span>
            <h3>EFFORTLESS STYLE</h3>
            <p>Versatile pieces that are easy to style and enjoy.</p>
          </article>
          <article>
            <span>03</span>
            <h3>THOUGHTFUL SHOPPING</h3>
            <p>A simple and convenient shopping experience.</p>
          </article>
        </div>
      </section>

      <section className="fh-about-bottom">
        <span className="eyebrow">YOUR STYLE, YOUR STORY</span>
        <h2>Find something <em>you love.</em></h2>
        <Link to="/shop" className="btn btn-light">
          SHOP NOW
        </Link>
      </section>
    </main>
  );
}


function Contact() {
  const contactOnWhatsApp = () => {
    const message =
      'Hello Fashion Hub! I would like some assistance with my order or products.';

    window.open(
      `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  return (
    <main className="fh-contact-page">
      <section className="fh-contact-hero">
        <span className="eyebrow">WE ARE HERE TO HELP</span>
        <h1>Let's <em>connect.</em></h1>
        <p>Have a question? We would be happy to help.</p>
      </section>

      <section className="fh-contact-content wrap">
        <div className="fh-contact-intro">
          <span className="eyebrow">CONTACT FASHION HUB</span>
          <h2>We're just a <em>message away.</em></h2>
          <p>
            Need help with a product, order, delivery or return?
            Contact us on WhatsApp and share your question.
          </p>
        </div>

        <div className="fh-contact-card">
          <div className="fh-contact-icon">
            <MessageCircle size={30} />
          </div>
          <h3>Chat with us</h3>
          <p>
            Send us a message on WhatsApp for product information
            and order-related assistance.
          </p>
          <button
            type="button"
            className="fh-contact-whatsapp"
            onClick={contactOnWhatsApp}
          >
            <MessageCircle size={19} />
            CHAT ON WHATSAPP
          </button>
        </div>
      </section>

      <section className="fh-contact-topics">
        <div className="wrap">
          <span className="eyebrow">HOW CAN WE HELP?</span>
          <h2>We're happy to assist.</h2>

          <div className="fh-contact-topics-grid">
            <article>
              <ShoppingBag size={25} />
              <h3>Product information</h3>
              <p>Ask us about sizes, colours and product details.</p>
            </article>
            <article>
              <CheckCircle2 size={25} />
              <h3>Order assistance</h3>
              <p>Get help with your order and its status.</p>
            </article>
            <article>
              <ArrowRight size={25} />
              <h3>Other questions</h3>
              <p>Contact us if you need any other assistance.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="fh-contact-bottom">
        <span className="eyebrow">FASHION HUB</span>
        <h2>Thank you for shopping with us.</h2>
        <Link to="/shop" className="btn btn-light">
          CONTINUE SHOPPING
        </Link>
      </section>
    </main>
  );
}


// ==========================================
// CART PAGE
// ==========================================

function Cart({ cart, setCart }) {
  const update = (id, size, delta) => {
    const next = cart.map(x =>
      x.id === id && x.size === size
        ? { ...x, qty: Math.max(1, x.qty + delta) }
        : x
    );

    setCart(next);
    save('fh-cart', next);
  };

  const remove = (id, size) => {
    const next = cart.filter(
      x => !(x.id === id && x.size === size)
    );

    setCart(next);
    save('fh-cart', next);
  };

  const total = cart.reduce(
    (s, x) => s + x.price * x.qty,
    0
  );

  const contactOnWhatsApp = () => {
    const itemsMessage = cart.map(x =>
      `${x.name} | Size: ${x.size || 'M'} | Qty: ${x.qty} | Price: ${money(x.price)}`
    ).join('\n');

    const message =
      `Hello! I would like more information about my Fashion Hub cart:\n\n` +
      `${itemsMessage}\n\n` +
      `Total: ${money(total)}\n\n` +
      `Please share more details.`;

    const whatsappURL =
      `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

    window.open(whatsappURL, '_blank', 'noopener,noreferrer');
  };

  return (
    <main className="wrap page">
      <div className="breadcrumbs">HOME / YOUR BAG</div>

      <h1 className="heading-with-back">
        <BackButton />
        Your <em>bag.</em>
      </h1>

      {!cart.length ? (
        <div className="empty">
          Your bag is waiting for something good.
          <br />
          <Link className="btn btn-dark" to="/shop">
            EXPLORE THE COLLECTION
          </Link>
        </div>
      ) : (
        <div className="cart-layout">
          <div>
            {cart.map(x => (
              <div
                className="cart-row"
                key={`${x.id}-${x.size}`}
              >
                <img src={x.image} alt={x.name} />

                <div className="cart-desc">
                  <b>{x.name}</b>
                  <span className="muted">
                    Size: {x.size || 'M'}
                  </span>
                  <b>{money(x.price)}</b>

                  <div className="qty">
                    <button onClick={() => update(x.id, x.size, -1)}>
                      <Minus size={14} />
                    </button>

                    {x.qty}

                    <button onClick={() => update(x.id, x.size, 1)}>
                      <Plus size={14} />
                    </button>
                  </div>
                </div>

                <button
                  className="icon-btn"
                  onClick={() => remove(x.id, x.size)}
                  aria-label="Remove"
                >
                  <Trash2 />
                </button>
              </div>
            ))}
          </div>

          <aside className="summary">
            <h3>ORDER SUMMARY</h3>

            <div>
              <span>Subtotal</span>
              <b>{money(total)}</b>
            </div>

            <div>
              <span>Shipping</span>
              <span>
                {total >= 1999 ? 'FREE' : 'Calculated at checkout'}
              </span>
            </div>

            <div className="total">
              <span>Total</span>
              <b>{money(total)}</b>
            </div>

            <button
              type="button"
              className="btn full"
              onClick={contactOnWhatsApp}
              style={{
                backgroundColor: '#25D366',
                color: '#ffffff',
                marginBottom: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                border: 'none',
                cursor: 'pointer',
                width: '100%'
              }}
            >
              <MessageCircle size={19} />
              ASK ON WHATSAPP
            </button>

            <Link className="btn btn-dark full" to="/checkout">
              CONTINUE TO CHECKOUT
              <ArrowRight size={17} />
            </Link>

            <p className="muted">
              Taxes and delivery details are confirmed at checkout.
            </p>
          </aside>
        </div>
      )}
    </main>
  );
}


// ==========================================
// WISHLIST PAGE
// ==========================================

function Wishlist({ products, wishlist, onWish, onAdd }) {
  const saved = products.filter(
    p => wishlist.includes(p.id)
  );

  return (
    <main className="wrap page cart-page">
      <div className="breadcrumbs">HOME / WISHLIST</div>

      <h1 className="heading-with-back">
        <BackButton />
        Your <em>saved pieces.</em>
      </h1>

      {saved.length ? (
        <div className="product-grid">
          {saved.map(p => (
            <ProductCard
              key={p.id}
              p={p}
              wish={true}
              onWish={onWish}
              onAdd={onAdd}
            />
          ))}
        </div>
      ) : (
        <div className="empty">
          Your wishlist is empty.
          <Link className="btn btn-dark" to="/shop">
            FIND YOUR FAVOURITES
          </Link>
        </div>
      )}
    </main>
  );
}


// ==========================================
// CHECKOUT PAGE
// ==========================================


function Checkout({ cart, onOrderPlaced }) {
  const [done, setDone] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [paymentContacted, setPaymentContacted] = useState(false);

  const [form, setForm] = useState({
    name: localStorage.getItem('fh-name') || '',
    email: localStorage.getItem('fh-email') || '',
    phone: '',
    address: '',
    city: '',
    pincode: ''
  });

  const change = e => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const total = cart.reduce(
    (sum, item) =>
      sum + Number(item.price || 0) * Number(item.qty || 0),
    0
  );

  // OPEN WHATSAPP BEFORE PLACING ONLINE ORDER
  const contactForPayment = () => {
    if (
      !form.name.trim() ||
      !form.phone.trim() ||
      !form.address.trim() ||
      !form.city.trim() ||
      !form.pincode.trim()
    ) {
      alert('Please complete your delivery details first.');
      return;
    }

    const fullAddress =
      `${form.address}, ${form.city} - ${form.pincode}`;

    const itemLines = cart.map(item =>
      `${item.name} | Size: ${item.size || 'M'} | Qty: ${item.qty} | ${money(Number(item.price || 0) * Number(item.qty || 0))}`
    ).join('\n');

    const message =
      `Hello Fashion Hub!\n\n` +
      `I want to make an online payment for my order.\n\n` +
      `Customer Name: ${form.name}\n` +
      `Phone: ${form.phone}\n` +
      `Email: ${form.email}\n` +
      `Delivery Address: ${fullAddress}\n\n` +
      `ORDER DETAILS:\n${itemLines}\n\n` +
      `TOTAL AMOUNT: ${money(total)}\n\n` +
      `Please share your UPI ID or payment QR code so I can complete the payment.\n\n` +
      `Thank you!`;

    const url =
      `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

    window.open(url, '_blank', 'noopener,noreferrer');

    setPaymentContacted(true);
  };

  // PLACE ORDER AFTER CUSTOMER HAS CONTACTED SELLER
  const submit = async e => {
    e.preventDefault();

    const token = localStorage.getItem('fh-token');

    if (!token) {
      alert('Please sign in before placing an order.');
      return;
    }

    if (!cart.length) {
      alert('Your bag is empty.');
      return;
    }

    if (
      !form.name.trim() ||
      !form.email.trim() ||
      !form.phone.trim() ||
      !form.address.trim() ||
      !form.city.trim() ||
      !form.pincode.trim()
    ) {
      alert('Please complete all delivery details.');
      return;
    }

    if (paymentMethod === 'Online' && !paymentContacted) {
      alert('Please contact Fashion Hub on WhatsApp for payment details first.');
      return;
    }

    if (loading) return;

    try {
      setLoading(true);

      const fullAddress =
        `${form.address}, ${form.city} - ${form.pincode}`;

      const orderData = {
        customer_name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: fullAddress,
        payment_method: paymentMethod,
        items: cart.map(item => ({
          product_id: item.id,
          quantity: item.qty,
          size: item.size || 'M'
        }))
      };

      const endpoint = paymentMethod === 'COD'
        ? '/orders'
        : '/demo-online-orders';

      const response = await axios.post(
        `${API}${endpoint}`,
        orderData,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const createdOrderId =
        response.data.order_id || response.data.id;

      setOrderId(createdOrderId || null);
      setDone(true);

      onOrderPlaced();

    } catch (error) {
      console.error(
        'Checkout error:',
        error.response?.data || error.message
      );

      alert(
        error.response?.data?.detail ||
        'Could not place your order. Please try again.'
      );

    } finally {
      setLoading(false);
    }
  };

  // BEAUTIFUL ORDER SUCCESS CARD
  if (done) {
    return (
      <main className="fh-thankyou-page">
        <style>{`
          .fh-thankyou-page {
            min-height: 75vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 55px 18px;
            background: #f8f5f0;
          }

          .fh-thankyou-card {
            width: 100%;
            max-width: 570px;
            padding: 48px 35px;
            text-align: center;
            background: #fff;
            border: 1px solid #e9e0d5;
            box-shadow: 0 18px 55px rgba(50, 35, 20, 0.08);
          }

          .fh-thankyou-check {
            width: 76px;
            height: 76px;
            display: flex;
            align-items: center;
            justify-content: center;
            margin: 0 auto 25px;
            border-radius: 50%;
            background: #e8f4e9;
            color: #32834b;
          }

          .fh-thankyou-card .eyebrow {
            letter-spacing: 3px;
          }

          .fh-thankyou-card h1 {
            margin: 13px 0;
            font-family: 'Playfair Display', serif;
            font-size: clamp(34px, 6vw, 48px);
            font-weight: 500;
            color: #29251f;
          }

          .fh-thankyou-card h1 em {
            font-weight: 500;
          }

          .fh-thankyou-message {
            max-width: 390px;
            margin: 0 auto 25px;
            color: #77716a;
            line-height: 1.8;
          }

          .fh-order-number {
            padding: 17px;
            margin: 25px 0;
            background: #f8f5f0;
            color: #37312a;
          }

          .fh-order-number span {
            display: block;
            margin-bottom: 6px;
            font-size: 11px;
            letter-spacing: 2px;
            color: #888077;
          }

          .fh-order-number strong {
            font-size: 21px;
          }

          .fh-payment-notice {
            padding: 17px;
            margin: 20px 0 25px;
            background: #fff8e9;
            border: 1px solid #f0dfba;
            color: #765820;
            text-align: left;
            font-size: 13px;
            line-height: 1.7;
          }

          .fh-thankyou-actions {
            display: flex;
            flex-direction: column;
            gap: 13px;
            align-items: center;
          }

          .fh-thankyou-actions .btn {
            width: 100%;
            justify-content: center;
          }

          .fh-thankyou-actions .text-link {
            margin-top: 5px;
          }

          @media (max-width: 480px) {
            .fh-thankyou-card {
              padding: 38px 20px;
            }
          }
        `}</style>

        <div className="fh-thankyou-card">
          <div className="fh-thankyou-check">
            <CheckCircle2 size={42} />
          </div>

          <span className="eyebrow">FASHION HUB</span>

          <h1>
            Thank you for<br />
            your <em>order!</em>
          </h1>

          <p className="fh-thankyou-message">
            Your order has been successfully placed.
            Thank you for choosing Fashion Hub.
            We appreciate your support!
          </p>

          <div className="fh-order-number">
            <span>YOUR ORDER NUMBER</span>
            <strong>#{orderId || 'CONFIRMED'}</strong>
          </div>

          {paymentMethod === 'Online' ? (
            <div className="fh-payment-notice">
              <strong>Online payment confirmation</strong>
              <br />
              Your order has been submitted. Your payment is
              awaiting confirmation by Fashion Hub. Please
              keep your payment confirmation safely and contact
              the seller if you need assistance.
            </div>
          ) : (
            <div className="fh-payment-notice">
              <strong>Cash on Delivery</strong>
              <br />
              Please keep the order amount ready and pay when
              your order is delivered.
            </div>
          )}

          <div className="fh-thankyou-actions">
            <Link
              className="btn btn-dark"
              to="/my-orders"
            >
              VIEW MY ORDERS <ArrowRight size={17} />
            </Link>

            <Link
              className="text-link"
              to="/shop"
            >
              CONTINUE SHOPPING
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="wrap page">
      <div className="breadcrumbs">HOME / CHECKOUT</div>

      <h1 className="heading-with-back">
        <BackButton /> Delivery <em>details.</em>
      </h1>

      <form className="checkout-form" onSubmit={submit}>
        <div className="form-grid">
          {[
            ['name', 'Full name'],
            ['email', 'Email address'],
            ['phone', 'Phone number'],
            ['city', 'City'],
            ['pincode', 'PIN code']
          ].map(([name, label]) => (
            <label key={name}>
              {label}

              <input
                name={name}
                required
                value={form[name]}
                onChange={change}
                type={name === 'email' ? 'email' : 'text'}
                readOnly={name === 'email'}
              />
            </label>
          ))}

          <label className="wide">
            Full address

            <textarea
              name="address"
              required
              value={form.address}
              onChange={change}
            />
          </label>
        </div>

        <style>{`
          .fh-payment-options {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 12px;
            max-width: 620px;
          }

          .fh-payment-options .payment-card {
            padding: 15px;
            min-height: 0;
            cursor: pointer;
          }

          .fh-payment-options .payment-card-info h4 {
            margin: 7px 0 4px;
          }

          .fh-payment-options .payment-card-info p {
            margin: 0;
            font-size: 13px;
          }

          .fh-online-payment-box {
            max-width: 620px;
            margin-top: 20px;
            padding: 20px;
            border: 1px solid #dce9df;
            background: #f5faf6;
          }

          .fh-online-payment-box h4 {
            margin: 0 0 8px;
          }

          .fh-online-payment-box p {
            margin: 0 0 15px;
            color: #666;
            font-size: 13px;
            line-height: 1.7;
          }

          .fh-whatsapp-payment {
            width: 100%;
            min-height: 48px;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 9px;
            padding: 12px 18px;
            border: 0;
            background: #25D366;
            color: #fff;
            font-weight: 700;
            cursor: pointer;
          }

          .fh-whatsapp-payment:hover {
            background: #1eae52;
          }

          .fh-payment-ready {
            margin-top: 12px;
            color: #287a42;
            font-size: 13px;
            font-weight: 600;
          }

          @media (max-width: 600px) {
            .fh-payment-options {
              grid-template-columns: 1fr;
            }
          }
        `}</style>

        <div className="payment-section">
          <div className="payment-heading">
            <h3>PAYMENT METHOD</h3>
          </div>

          <div className="payment-options fh-payment-options">
            <label className={`payment-card ${paymentMethod === 'COD' ? 'payment-selected' : ''}`}>
              <div className="payment-card-top">
                <div className="payment-icon">
                  <ShoppingBag size={21} />
                </div>

                <input
                  type="radio"
                  name="payment_method"
                  value="COD"
                  checked={paymentMethod === 'COD'}
                  onChange={() => {
                    setPaymentMethod('COD');
                    setPaymentContacted(false);
                  }}
                />
              </div>

              <div className="payment-card-info">
                <h4>Cash on Delivery</h4>
                <p>Pay when your order arrives.</p>
              </div>
            </label>

            <label className={`payment-card ${paymentMethod === 'Online' ? 'payment-selected' : ''}`}>
              <div className="payment-card-top">
                <div className="payment-icon">
                  <MessageCircle size={21} />
                </div>

                <input
                  type="radio"
                  name="payment_method"
                  value="Online"
                  checked={paymentMethod === 'Online'}
                  onChange={() => {
                    setPaymentMethod('Online');
                    setPaymentContacted(false);
                  }}
                />
              </div>

              <div className="payment-card-info">
                <h4>Online Payment</h4>
                <p>Get UPI ID or QR code on WhatsApp.</p>
              </div>
            </label>
          </div>

          {paymentMethod === 'Online' && (
            <div className="fh-online-payment-box">
              <h4>Pay securely through UPI</h4>

              <p>
                First contact Fashion Hub on WhatsApp to request
                the UPI ID or payment QR code. Complete your
                payment, then return here and place your order.
              </p>

              <button
                type="button"
                className="fh-whatsapp-payment"
                onClick={contactForPayment}
              >
                <MessageCircle size={20} />
                {paymentContacted
                  ? 'OPEN WHATSAPP AGAIN'
                  : 'GET UPI ID / QR CODE ON WHATSAPP'}
              </button>

              {paymentContacted && (
                <div className="fh-payment-ready">
                  ✓ WhatsApp opened. After completing payment,
                  return here to place your order.
                </div>
              )}
            </div>
          )}
        </div>

        <div className="checkout-total">
          <b>Order total</b>
          <b>{money(total)}</b>
        </div>

        <button
          className="btn btn-dark"
          type="submit"
          disabled={
            !cart.length ||
            loading ||
            (paymentMethod === 'Online' && !paymentContacted)
          }
        >
          {loading
            ? 'PLEASE WAIT...'
            : 'PLACE ORDER'}

          {!loading && <ArrowRight size={17} />}
        </button>
      </form>
    </main>
  );
}



// ==========================================
// LOGIN AND REGISTER PAGE
// ==========================================

function Account({ onLogin }) {
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: ''
  });

  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async e => {
    e.preventDefault();

    try {
      setLoading(true);
      setMessage('');

      const endpoint =
        mode === 'login'
          ? '/auth/login'
          : '/auth/register';

      const res = await axios.post(
        `${API}${endpoint}`,
        {
          ...form,
          email: form.email.trim().toLowerCase()
        }
      );

      if (mode === 'login' && res.data.access_token) {
        const userRole = res.data.role || 'customer';

        localStorage.setItem('fh-token', res.data.access_token);
        localStorage.setItem('fh-role', userRole);
        localStorage.setItem('fh-email', res.data.email || form.email);
        localStorage.setItem('fh-name', res.data.name || '');

        onLogin(res.data.access_token, userRole);

        navigate(
          userRole === 'admin' ? '/admin' : '/',
          { replace: true }
        );

      } else {
        setMessage('Account created successfully. Please sign in.');

        setMode('login');

        setForm({
          name: '',
          email: form.email,
          password: ''
        });
      }

    } catch (error) {
      console.error(
        'Account error:',
        error.response?.data || error.message
      );

      setMessage(
        error.response?.data?.detail ||
        'Could not connect. Please check that the backend is running.'
      );

    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="wrap page account">
      <span className="eyebrow">
        WELCOME TO FASHION HUB
      </span>

      <h1>
        {mode === 'login'
          ? 'Good to see you.'
          : 'Create your account.'}
      </h1>

      <p className="muted">
        Sign in to explore our collections and manage your orders.
      </p>

      <div className="account-tabs">
        <button
          type="button"
          className={mode === 'login' ? 'selected' : ''}
          onClick={() => {
            setMode('login');
            setMessage('');
          }}
        >
          LOGIN
        </button>

        <button
          type="button"
          className={mode === 'register' ? 'selected' : ''}
          onClick={() => {
            setMode('register');
            setMessage('');
          }}
        >
          REGISTER
        </button>
      </div>

      <form onSubmit={submit}>
        {mode === 'register' && (
          <label>
            Full name

            <input
              required
              value={form.name}
              onChange={e =>
                setForm({
                  ...form,
                  name: e.target.value
                })
              }
            />
          </label>
        )}

        <label>
          Email address

          <input
            required
            type="email"
            value={form.email}
            onChange={e =>
              setForm({
                ...form,
                email: e.target.value
              })
            }
          />
        </label>

        <label>
          Password

          <input
            required
            type="password"
            minLength="8"
            value={form.password}
            onChange={e =>
              setForm({
                ...form,
                password: e.target.value
              })
            }
          />
        </label>

        <button
          className="btn btn-dark full"
          type="submit"
          disabled={loading}
        >
          {loading
            ? 'PLEASE WAIT...'
            : mode === 'login'
              ? 'SIGN IN'
              : 'CREATE ACCOUNT'}
        </button>

        {message && <p className="notice">{message}</p>}
      </form>
    </main>
  );
}


// ==========================================
// MAIN APP
// ==========================================

export default function App() {
  const navigate = useNavigate();
  const [catalog, setCatalog] = useState(sampleProducts);

  const [wishlist, setWishlist] = useState(
    () => read('fh-wishlist')
  );

  const [cart, setCart] = useState(
    () => read('fh-cart')
  );

  const [authToken, setAuthToken] = useState(
    localStorage.getItem('fh-token') || ''
  );

  const [userRole, setUserRole] = useState(
    localStorage.getItem('fh-role') || ''
  );

  const [authChecked, setAuthChecked] = useState(false);


  // LOAD PRODUCTS FROM BACKEND

  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      try {
        const response = await axios.get(`${API}/products`);

        const data = Array.isArray(response.data)
          ? response.data
          : response.data.products ||
          response.data.items ||
          [];

        if (!cancelled && data.length > 0) {
          setCatalog(data.map(normalizeProduct));

          console.log(
            'Products loaded from backend:',
            data
          );
        }

      } catch (error) {
        console.error(
          'Could not load backend products:',
          error.response?.data || error.message
        );
      }
    }

    loadProducts();

    return () => {
      cancelled = true;
    };
  }, []);


  useEffect(() => {
    setAuthChecked(true);
  }, []);


  // LOGIN

  const handleLogin = (token, role) => {
    setAuthToken(token);
    setUserRole(role);

    localStorage.setItem('fh-token', token);
    localStorage.setItem('fh-role', role);
  };


  // LOGOUT

  const handleLogout = () => {
    localStorage.removeItem('fh-token');
    localStorage.removeItem('fh-role');
    localStorage.removeItem('fh-email');
    localStorage.removeItem('fh-name');

    setAuthToken('');
    setUserRole('');
    navigate('/account', { replace: true });
  };


  // WISHLIST

  const onWish = id => {
    const next = wishlist.includes(id)
      ? wishlist.filter(x => x !== id)
      : [...wishlist, id];

    setWishlist(next);
    save('fh-wishlist', next);
  };


  // ADD TO CART

  const onAdd = (p, size = 'M') => {
    const next = [...cart];

    const found = next.find(
      x =>
        String(x.id) === String(p.id) &&
        x.size === size
    );

    if (found) {
      found.qty++;
    } else {
      next.push({
        ...p,
        size,
        qty: 1
      });
    }

    setCart(next);
    save('fh-cart', next);

    alert('Added to your bag');
  };


  // AFTER ORDER PLACED

  const onOrderPlaced = () => {
    setCart([]);
    save('fh-cart', []);
  };


  if (!authChecked) {
    return (
      <div className="empty">
        Loading Fashion Hub...
      </div>
    );
  }


  // LOGIN FIRST

  if (!authToken) {
    return (
      <Routes>
        <Route
          path="/account"
          element={<Account onLogin={handleLogin} />}
        />

        <Route
          path="*"
          element={<Navigate to="/account" replace />}
        />
      </Routes>
    );
  }


  const isAdmin = userRole === 'admin';


  // AUTHENTICATED PAGES

  return (
    <>
      <Header
        wishCount={wishlist.length}
        cartCount={cart.reduce((s, x) => s + x.qty, 0)}
        onLogout={handleLogout}
      />

      <Routes>

        <Route
          path="/about"
          element={isAdmin ? <Navigate to="/admin" replace /> : <About />}
        />

        <Route
          path="/contact"
          element={isAdmin ? <Navigate to="/admin" replace /> : <Contact />}
        />
        <Route
          path="/"
          element={
            isAdmin
              ? <Navigate to="/admin" replace />
              : (
                <Home
                  products={catalog}
                  wishlist={wishlist}
                  onWish={onWish}
                  onAdd={onAdd}
                />
              )
          }
        />

        <Route
          path="/shop"
          element={
            isAdmin
              ? <Navigate to="/admin" replace />
              : (
                <Shop
                  products={catalog}
                  wishlist={wishlist}
                  onWish={onWish}
                  onAdd={onAdd}
                />
              )
          }
        />

        <Route
          path="/product/:id"
          element={
            isAdmin
              ? <Navigate to="/admin" replace />
              : (
                <Product
                  products={catalog}
                  wishlist={wishlist}
                  onWish={onWish}
                  onAdd={onAdd}
                />
              )
          }
        />

        <Route
          path="/wishlist"
          element={
            isAdmin
              ? <Navigate to="/admin" replace />
              : (
                <Wishlist
                  products={catalog}
                  wishlist={wishlist}
                  onWish={onWish}
                  onAdd={onAdd}
                />
              )
          }
        />

        <Route
          path="/cart"
          element={
            isAdmin
              ? <Navigate to="/admin" replace />
              : (
                <Cart
                  cart={cart}
                  setCart={setCart}
                />
              )
          }
        />

        <Route
          path="/checkout"
          element={
            isAdmin
              ? <Navigate to="/admin" replace />
              : (
                <Checkout
                  cart={cart}
                  onOrderPlaced={onOrderPlaced}
                />
              )
          }
        />

        <Route
          path="/my-orders"
          element={
            isAdmin
              ? <Navigate to="/admin" replace />
              : <MyOrders />
          }
        />

        <Route
          path="/admin"
          element={
            isAdmin
              ? <Admin />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/account"
          element={
            <Navigate
              to={isAdmin ? '/admin' : '/'}
              replace
            />
          }
        />

        <Route
          path="*"
          element={
            <Navigate
              to={isAdmin ? '/admin' : '/'}
              replace
            />
          }
        />
      </Routes>

      <Footer />
    </>
  );
}
