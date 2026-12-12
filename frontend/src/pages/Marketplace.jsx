import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  PlusCircle,
  ShoppingBag,
  Trash2,
  Tag,
  MapPin,
  IndianRupee,
  Navigation,
  Globe,
  Sparkles,
  MessageCircle,
  X,
  Search,
  Bookmark,
  Share2,
  Flag,
} from 'lucide-react';
import API from '../api';
import { useAuth } from '../context/AuthContext';
import LocationBanner from '../components/LocationBanner';
import ImageUpload from '../components/ImageUpload';
import SharePostModal from '../components/SharePostModal';
import ErrorBanner from '../components/ErrorBanner';

const categories = ['Electronics', 'Furniture', 'Clothing', 'Books', 'Vehicles', 'Services', 'Food', 'Other'];

const scopeLabels = {
  pincode: { text: 'your block', color: '#10b981', icon: <Navigation size={14} /> },
  city: { text: 'your city', color: '#f59e0b', icon: <MapPin size={14} /> },
  all: { text: 'everywhere', color: '#a78bfa', icon: <Globe size={14} /> },
};

const Marketplace = () => {
  const { user, updateProfile } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [filterCat, setFilterCat] = useState('');
  const [search, setSearch] = useState('');
  const [newItem, setNewItem] = useState({
    title: '',
    description: '',
    price: '',
    category: 'Other',
    negotiable: false,
    images: [],
  });
  const [creating, setCreating] = useState(false);
  const [scope, setScope] = useState('all');
  const [scopeLocation, setScopeLocation] = useState(null);
  const [activeItem, setActiveItem] = useState(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [shareItem, setShareItem] = useState(null);
  const [reportItemTarget, setReportItemTarget] = useState(null);
  const [reportItemReason, setReportItemReason] = useState('Scam or misleading listing');
  const [reportingItem, setReportingItem] = useState(false);
  const [reportItemDone, setReportItemDone] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [actionError, setActionError] = useState('');

  const fetchItems = async (searchTerm = search) => {
    setLoading(true);
    setFetchError('');
    try {
      const params = {};
      if (filterCat) params.category = filterCat;
      if (searchTerm.trim()) params.search = searchTerm.trim();
      const { data } = await API.get('/marketplace', { params });
      setItems(data.items || data);
      setScope(data.scope || 'all');
      setScopeLocation(data.location || null);
    } catch (err) {
      console.error(err);
      setFetchError(err.friendlyMessage || 'Could not load marketplace listings. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchItems(search);
    }, 220);
    return () => clearTimeout(timer);
  }, [filterCat, search]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    setActionError('');
    try {
      await API.post('/marketplace', { ...newItem, price: Number(newItem.price) });
      setNewItem({ title: '', description: '', price: '', category: 'Other', negotiable: false, images: [] });
      setShowCreate(false);
      fetchItems(search);
    } catch (err) {
      console.error(err);
      setActionError(err.friendlyMessage || 'Could not create listing. Please try again.');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Remove this listing?')) return;
    try {
      await API.delete(`/marketplace/${id}`);
      setItems((prev) => prev.filter((i) => i._id !== id));
      if (activeItem?._id === id) setActiveItem(null);
    } catch (err) {
      console.error(err);
    }
  };

  const handleStatusChange = async (id, nextStatus) => {
    try {
      await API.put(`/marketplace/${id}`, { status: nextStatus });
      setItems((prev) =>
        nextStatus === 'sold'
          ? prev.filter((i) => i._id !== id)
          : prev.map((i) => (i._id === id ? { ...i, status: nextStatus } : i))
      );
      if (activeItem?._id === id) {
        if (nextStatus === 'sold') setActiveItem(null);
        else setActiveItem((prev) => ({ ...prev, status: nextStatus }));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleSave = async (e, itemId) => {
    e.stopPropagation();
    try {
      const { data } = await API.post(`/marketplace/${itemId}/save`);
      updateProfile({ savedItems: data.savedItems });
    } catch (err) {
      console.error(err);
    }
  };

  const handleReportItemSubmit = async (e) => {
    e.preventDefault();
    if (!reportItemTarget?._id || reportingItem) return;
    setReportingItem(true);
    try {
      await API.post(`/marketplace/${reportItemTarget._id}/report`, { reason: reportItemReason });
      setReportItemDone(true);
      window.dispatchEvent(new Event('localconnect:notifications-updated'));
      setTimeout(() => {
        setReportItemTarget(null);
        setReportItemDone(false);
      }, 1300);
    } catch (err) {
      console.error(err);
    } finally {
      setReportingItem(false);
    }
  };

  const scopeInfo = scopeLabels[scope] || scopeLabels.all;
  const savedItemIds = user?.savedItems || [];

  return (
    <div className="marketplace-page gz-page-wrap">
      <LocationBanner />

      <div className="gz-page-hero">
        <div className="gz-hero-text">
          <span className="gz-kicker-chip">
            <ShoppingBag size={13} /> BLOCK MARKET
          </span>
          <h2>Local Drops &amp; Thrift</h2>
          {user?.location?.city && (
            <p className="gz-hero-sub">
              <MapPin size={14} /> Closest listings to your pincode appear first
            </p>
          )}
        </div>
        <div className="gz-market-hero-right">
          <div className="gz-search-pill">
            <Search className="gz-search-icon" size={15} />
            <input
              type="text"
              placeholder="Search items..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button type="button" className="gz-search-clear" onClick={() => setSearch('')}>
                <X size={14} />
              </button>
            )}
          </div>
          <button
            className={`btn gz-cta-btn ${showCreate ? 'gz-btn-muted' : 'btn-primary'}`}
            onClick={() => setShowCreate(!showCreate)}
          >
            {showCreate ? <><X size={18} /> Close</> : <><PlusCircle size={18} /> Sell Item</>}
          </button>
        </div>
      </div>

      {showCreate && (
        <form className="create-post-card gz-composer-card" onSubmit={handleCreate}>
          <div className="gz-composer-top">
            <Sparkles size={15} />
            <span>Drop an item for your neighborhood</span>
          </div>
          <input
            type="text"
            placeholder="Item title (e.g. Vintage Lamp, Study Desk)"
            value={newItem.title}
            onChange={(e) => setNewItem({ ...newItem, title: e.target.value })}
            required
          />
          <textarea
            placeholder="Condition, pickup details, or vibe..."
            value={newItem.description}
            onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
            rows={2}
            required
          />
          <div className="create-post-options">
            <input
              type="number"
              placeholder="Price (₹)"
              value={newItem.price}
              onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
              required
              min="0"
            />
            <select
              value={newItem.category}
              onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <label className="gz-neg-check">
              <input
                type="checkbox"
                checked={newItem.negotiable}
                onChange={(e) => setNewItem({ ...newItem, negotiable: e.target.checked })}
              />
              <span>Negotiable</span>
            </label>
            <button type="submit" className="btn btn-primary gz-cta-btn" disabled={creating}>
              {creating ? <span className="spinner-small"></span> : 'List Drop'}
            </button>
          </div>
          <ImageUpload
            multiple
            label="Add Photos"
            onUpload={(urls) =>
              setNewItem({
                ...newItem,
                images: [...newItem.images, ...(Array.isArray(urls) ? urls : [urls])],
              })
            }
          />
        </form>
      )}

      <div className="gz-filter-scroll">
        <button
          className={`gz-filter-chip ${!filterCat ? 'active' : ''}`}
          onClick={() => setFilterCat('')}
        >
          All Drops
        </button>
        {categories.map((c) => (
          <button
            key={c}
            className={`gz-filter-chip ${filterCat === c ? 'active' : ''}`}
            onClick={() => setFilterCat(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {!loading && items.length > 0 && (
        <div className="scope-indicator gz-scope-pill" style={{ borderColor: scopeInfo.color }}>
          <span style={{ color: scopeInfo.color }}>{scopeInfo.icon}</span>
          <span>
            Showing <strong>{items.length}</strong> listing{items.length !== 1 ? 's' : ''} from{' '}
            <strong style={{ color: scopeInfo.color }}>
              {scopeLocation && !search ? `${scopeLocation} (${scopeInfo.text})` : scopeInfo.text}
            </strong>
          </span>
        </div>
      )}

      {actionError && <ErrorBanner message={actionError} />}

      {loading ? (
        <div className="page-loader">
          <div className="spinner"></div>
        </div>
      ) : fetchError ? (
        <ErrorBanner message={fetchError} onRetry={() => fetchItems(search)} />
      ) : items.length === 0 ? (
        <div className="gz-empty-drops">
          <ShoppingBag size={38} strokeWidth={1.3} />
          <h3>Nothing listed here yet</h3>
          <p>Got something cool to pass on? Drop the first listing for your block.</p>
        </div>
      ) : (
        <div className="marketplace-grid gz-market-grid">
          {items.map((item) => {
            const isSeller = item.seller?._id === user?._id;
            const isSold = item.status === 'sold';
            const isReserved = item.status === 'reserved';
            const isSaved = savedItemIds.includes(item._id);
            return (
              <div
                key={item._id}
                className={`market-card gz-market-card ${isSold ? 'sold' : ''}`}
                onClick={() => {
                  setActiveItem(item);
                  setActivePhotoIdx(0);
                }}
                style={{ cursor: 'pointer' }}
              >
                {item.images && item.images.length > 0 && (
                  <div className="gz-market-thumb-wrap">
                    <img src={item.images[0]} alt={item.title} className="gz-market-thumb" />
                    {isSold && <span className="gz-sold-ribbon">SOLD</span>}
                    {isReserved && <span className="gz-reserved-ribbon">RESERVED</span>}
                  </div>
                )}

                <div className="market-card-header">
                  <h3>{item.title}</h3>
                  <span className="market-price gz-price-pill">
                    <IndianRupee size={13} />
                    {item.price}
                  </span>
                </div>

                <p className="market-desc">{item.description}</p>

                <div className="market-meta">
                  <span className="market-category gz-cat-pill">
                    <Tag size={12} /> {item.category}
                  </span>
                  {item.negotiable && <span className="gz-neg-pill">Negotiable</span>}
                  {isReserved && !item.images?.length && (
                    <span className="gz-neg-pill reserved">Reserved</span>
                  )}
                  {item.location?.city && (
                    <span className="market-location">
                      <MapPin size={12} /> {item.location.area ? `${item.location.area}, ` : ''}
                      {item.location.city}
                    </span>
                  )}
                </div>

                <div className="gz-market-footer" onClick={(e) => e.stopPropagation()}>
                  <div className="market-seller">
                    <span>
                      by{' '}
                      <strong>
                        {item.seller?.username ? `@${item.seller.username}` : item.seller?.name || 'Neighbor'}
                      </strong>
                    </span>
                  </div>

                  <div className="gz-market-card-btns">
                    <button
                      type="button"
                      className={`gz-icon-pill ${isSaved ? 'saved' : ''}`}
                      onClick={(e) => handleToggleSave(e, item._id)}
                      title={isSaved ? 'Saved' : 'Save item'}
                    >
                      <Bookmark size={13} fill={isSaved ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      className="gz-icon-pill"
                      onClick={() => setShareItem(item)}
                      title="Share to Chat"
                    >
                      <Share2 size={13} />
                    </button>
                    {!isSeller && item.seller?.role !== 'admin' && (
                      <button
                        type="button"
                        className="gz-icon-pill"
                        onClick={() => setReportItemTarget(item)}
                        title="Report listing"
                      >
                        <Flag size={13} />
                      </button>
                    )}
                    {!isSeller && item.seller?._id && !isSold && (
                      <Link
                        to={`/messages?user=${item.seller._id}&name=${encodeURIComponent(item.seller.name || '')}&username=${encodeURIComponent(item.seller.username || '')}`}
                        className="gz-dm-chip"
                      >
                        <MessageCircle size={13} /> DM
                      </Link>
                    )}
                  </div>
                </div>

                {isSeller && (
                  <div className="market-actions" onClick={(e) => e.stopPropagation()}>
                    <select
                      className="gz-status-select"
                      value={item.status}
                      onChange={(e) => handleStatusChange(item._id, e.target.value)}
                    >
                      <option value="available">Available</option>
                      <option value="reserved">Reserved</option>
                      <option value="sold">Sold</option>
                    </select>
                    <button className="btn btn-small btn-danger" onClick={() => handleDelete(item._id)}>
                      <Trash2 size={14} /> Remove
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* In-App Marketplace Item Detail Modal */}
      {activeItem && (
        <div className="chat-confirm-overlay" onClick={() => setActiveItem(null)}>
          <div className="gz-item-modal" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="gz-item-modal-close" onClick={() => setActiveItem(null)}>
              <X size={18} />
            </button>

            {activeItem.images && activeItem.images.length > 0 && (
              <div className="gz-item-gallery">
                <img
                  src={activeItem.images[activePhotoIdx] || activeItem.images[0]}
                  alt={activeItem.title}
                  className="gz-item-main-img"
                />
                {activeItem.images.length > 1 && (
                  <div className="gz-item-thumbs">
                    {activeItem.images.map((img, i) => (
                      <img
                        key={i}
                        src={img}
                        alt=""
                        className={i === activePhotoIdx ? 'active' : ''}
                        onClick={() => setActivePhotoIdx(i)}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="gz-item-modal-body">
              <div className="gz-item-modal-top">
                <h3>{activeItem.title}</h3>
                <span className="market-price gz-price-pill">
                  <IndianRupee size={14} />
                  {activeItem.price}
                </span>
              </div>

              <div className="market-meta">
                <span className="market-category gz-cat-pill">
                  <Tag size={12} /> {activeItem.category}
                </span>
                {activeItem.negotiable && <span className="gz-neg-pill">Negotiable</span>}
                {activeItem.status === 'reserved' && (
                  <span className="gz-neg-pill reserved">Reserved</span>
                )}
                {activeItem.location?.city && (
                  <span className="market-location">
                    <MapPin size={12} /> {activeItem.location.area ? `${activeItem.location.area}, ` : ''}
                    {activeItem.location.city}
                  </span>
                )}
              </div>

              <p className="gz-item-modal-desc">{activeItem.description}</p>

              <div className="gz-item-modal-actions">
                <button
                  type="button"
                  className="gz-btn-outline"
                  onClick={() => {
                    setShareItem(activeItem);
                    setActiveItem(null);
                  }}
                >
                  <Share2 size={15} /> Share to Chat
                </button>
                {activeItem.seller?._id && activeItem.seller._id !== user?._id && (
                  <Link
                    to={`/messages?user=${activeItem.seller._id}&name=${encodeURIComponent(activeItem.seller.name || '')}&username=${encodeURIComponent(activeItem.seller.username || '')}`}
                    className="gz-btn-solid"
                  >
                    <MessageCircle size={15} /> Chat with Seller
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {shareItem && <SharePostModal item={shareItem} onClose={() => setShareItem(null)} />}

      {reportItemTarget && (
        <div className="chat-confirm-overlay" onClick={() => !reportingItem && setReportItemTarget(null)}>
          <form
            className="chat-confirm-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleReportItemSubmit}
          >
            <h4>Report listing</h4>
            {reportItemDone ? (
              <p style={{ color: '#4ade80' }}>Thanks! Listing reported for admin review.</p>
            ) : (
              <>
                <p>Report "{reportItemTarget.title}" to community moderators:</p>
                <input
                  type="text"
                  className="share-note-input"
                  style={{ marginBottom: 14 }}
                  value={reportItemReason}
                  onChange={(e) => setReportItemReason(e.target.value)}
                  required
                />
                <div className="chat-confirm-actions">
                  <button type="submit" className="chat-confirm-btn danger" disabled={reportingItem}>
                    {reportingItem ? 'Submitting...' : 'Submit Report'}
                  </button>
                  <button
                    type="button"
                    className="chat-confirm-btn cancel"
                    onClick={() => setReportItemTarget(null)}
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}
    </div>
  );
};

export default Marketplace;
