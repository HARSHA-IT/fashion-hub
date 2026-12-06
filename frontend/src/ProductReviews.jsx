
import React, { useEffect, useState } from 'react';
import axios from 'axios';
import './ProductReviews.css';
import {
  Star,
  Camera,
  Image as ImageIcon,
  Send,
  User,
  Loader2,
  MessageSquare,
  X,
  CheckCircle
} from 'lucide-react';

const API =
  import.meta.env.VITE_API_URL || 'http://localhost:8000';

const ProductReviews = ({
  productId,
  token = '',
  orderId = null,
  itemId = null,
  onSubmitted
}) => {
  const [reviews, setReviews] = useState([]);
  const [averageRating, setAverageRating] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);

  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState('');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const canReview = Boolean(token && orderId && itemId);

  const imageUrl = (url) => {
    if (!url) return '';

    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }

    return `${API.replace(/\/$/, '')}/${url.replace(/^\//, '')}`;
  };

  const loadReviews = async () => {
    if (!productId) return;

    try {
      setLoading(true);

      const response = await axios.get(
        `${API}/products/${productId}/reviews`
      );

      setReviews(response.data.reviews || []);
      setAverageRating(response.data.average_rating || 0);
      setReviewCount(response.data.review_count || 0);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        'Could not load product reviews.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReviews();
  }, [productId]);

  const handleImageChange = (event) => {
    const selectedFile = event.target.files?.[0];

    setError('');
    setSuccess('');

    if (!selectedFile) return;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!allowedTypes.includes(selectedFile.type)) {
      setError('Please select a JPG, PNG or WEBP image.');
      event.target.value = '';
      return;
    }

    if (selectedFile.size > 5 * 1024 * 1024) {
      setError('Image size must be 5 MB or less.');
      event.target.value = '';
      return;
    }

    setImage(selectedFile);

    const reader = new FileReader();

    reader.onloadend = () => {
      setPreview(reader.result);
    };

    reader.readAsDataURL(selectedFile);
  };

  const removeImage = () => {
    setImage(null);
    setPreview('');

    const input = document.getElementById(
      `review-image-${productId}-${itemId || 'view'}`
    );

    if (input) input.value = '';
  };

  const submitReview = async (event) => {
    event.preventDefault();

    setError('');
    setSuccess('');

    if (!canReview) {
      setError(
        'Please open the review form from an eligible delivered order.'
      );
      return;
    }

    if (title.trim().length < 2) {
      setError('Please enter a review title.');
      return;
    }

    if (comment.trim().length < 5) {
      setError('Please write at least 5 characters in your review.');
      return;
    }

    const formData = new FormData();

    formData.append('rating', String(rating));
    formData.append('title', title.trim());
    formData.append('comment', comment.trim());

    if (image) {
      formData.append('image', image);
    }

    try {
      setSubmitting(true);

      await axios.post(
        `${API}/my-orders/${orderId}/items/${itemId}/review`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      setSuccess('Your review was submitted successfully!');

      setTitle('');
      setComment('');
      setRating(5);
      setImage(null);
      setPreview('');

      const input = document.getElementById(
        `review-image-${productId}-${itemId}`
      );

      if (input) input.value = '';

      await loadReviews();

      if (onSubmitted) onSubmitted();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        'Could not submit your review. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderStars = (value, interactive = false) => (
    <div className="fh-review-stars">
      {[1, 2, 3, 4, 5].map((number) => (
        <button
          key={number}
          type="button"
          className={`fh-review-star ${
            number <= value ? 'active' : ''
          }`}
          disabled={!interactive}
          onClick={() => interactive && setRating(number)}
          aria-label={`${number} star${number > 1 ? 's' : ''}`}
        >
          <Star
            size={interactive ? 27 : 17}
            fill={number <= value ? 'currentColor' : 'none'}
          />
        </button>
      ))}
    </div>
  );

  return (
    <section className="fh-reviews">
      <div className="fh-reviews-heading">
        <div>
          <span className="fh-reviews-eyebrow">
            CUSTOMER FEEDBACK
          </span>

          <h2>Customer Reviews</h2>

          <p>Real experiences shared by Fashion Hub customers.</p>
        </div>

        <MessageSquare size={30} />
      </div>

      <div className="fh-rating-summary">
        <div className="fh-rating-number">
          <strong>{averageRating.toFixed(1)}</strong>

          {renderStars(Math.round(averageRating))}

          <span>
            Based on {reviewCount} review
            {reviewCount === 1 ? '' : 's'}
          </span>
        </div>

        <div className="fh-rating-message">
          <h3>What customers are saying</h3>
          <p>
            Your feedback helps other customers make
            confident shopping decisions.
          </p>
        </div>
      </div>

      {canReview && (
        <div className="fh-review-form-card">
          <h3>Write Your Review</h3>

          <p className="fh-review-form-subtitle">
            Share your experience with this product.
          </p>

          <form onSubmit={submitReview}>
            <label className="fh-review-label">
              Your Rating
            </label>

            {renderStars(rating, true)}

            <label
              className="fh-review-label"
              htmlFor={`review-title-${productId}-${itemId}`}
            >
              Review Title
            </label>

            <input
              id={`review-title-${productId}-${itemId}`}
              type="text"
              placeholder="Example: Loved this product!"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              required
            />

            <label
              className="fh-review-label"
              htmlFor={`review-comment-${productId}-${itemId}`}
            >
              Your Experience
            </label>

            <textarea
              id={`review-comment-${productId}-${itemId}`}
              placeholder="Tell us what you liked about this product..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={5}
              maxLength={2000}
              required
            />

            <label className="fh-review-label">
              Add a Product Photo (Optional)
            </label>

            <label
              className="fh-review-upload"
              htmlFor={`review-image-${productId}-${itemId}`}
            >
              <Camera size={22} />

              <span>
                Choose a photo
                <small>JPG, PNG or WEBP · Maximum 5 MB</small>
              </span>
            </label>

            <input
              id={`review-image-${productId}-${itemId}`}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageChange}
              hidden
            />

            {preview && (
              <div className="fh-review-preview">
                <img src={preview} alt="Review preview" />

                <button
                  type="button"
                  onClick={removeImage}
                  aria-label="Remove selected photo"
                >
                  <X size={17} />
                </button>
              </div>
            )}

            {error && (
              <div className="fh-review-message error">
                {error}
              </div>
            )}

            {success && (
              <div className="fh-review-message success">
                <CheckCircle size={17} />
                {success}
              </div>
            )}

            <button
              type="submit"
              className="fh-review-submit"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 size={18} className="fh-review-spinner" />
                  Submitting...
                </>
              ) : (
                <>
                  <Send size={17} />
                  Submit Review
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {!canReview && (
        <div className="fh-review-info">
          <ImageIcon size={20} />
          <p>
            Reviews can be submitted after delivery from an eligible
            order in My Orders.
          </p>
        </div>
      )}

      <div className="fh-review-list">
        <h3>
          All Reviews ({reviewCount})
        </h3>

        {loading ? (
          <div className="fh-review-loading">
            <Loader2 className="fh-review-spinner" />
            Loading reviews...
          </div>
        ) : reviews.length === 0 ? (
          <div className="fh-review-empty">
            <MessageSquare size={35} />

            <h4>No reviews yet</h4>

            <p>Be the first to share your experience!</p>
          </div>
        ) : (
          reviews.map((review) => (
            <article
              className="fh-review-item"
              key={review.id}
            >
              <div className="fh-review-user">
                <div className="fh-review-avatar">
                  <User size={20} />
                </div>

                <div>
                  <strong>{review.customer_name}</strong>

                  <span>
                    {review.created_at
                      ? new Date(review.created_at).toLocaleDateString(
                          'en-IN',
                          {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          }
                        )
                      : ''}
                  </span>
                </div>
              </div>

              <div className="fh-review-rating">
                {renderStars(review.rating)}

                {review.verified_purchase && (
                  <span className="fh-verified">
                    <CheckCircle size={14} />
                    Verified Purchase
                  </span>
                )}
              </div>

              <h4>{review.title}</h4>

              <p className="fh-review-comment">
                {review.comment}
              </p>

              {review.image_url && (
                <a
                  href={imageUrl(review.image_url)}
                  target="_blank"
                  rel="noreferrer"
                  className="fh-review-photo-link"
                >
                  <img
                    src={imageUrl(review.image_url)}
                    alt={`Photo shared by ${review.customer_name}`}
                    loading="lazy"
                  />
                </a>
              )}
            </article>
          ))
        )}
      </div>
    </section>
  );
};

export default ProductReviews;
