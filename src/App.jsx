import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'

const productSeed = [
  { id: 'adire-midi', name: 'The Adire Midi Dress', category: 'Dresses', price: 68500, image: 'photo-1539008835657-9e8e9680c956', tag: 'Bestseller', description: 'A modern heirloom in hand-dyed adire. Cut with a sculpted waist, softly gathered sleeves and an effortless midi hem.', sizes: ['XS', 'S', 'M', 'L', 'XL'], colors: ['Indigo', 'Ivory'], stock: 12, madeToOrder: false },
  { id: 'lagos-set', name: 'Lagos Linen Co-ord', category: 'Two-Piece Sets', price: 82500, image: 'photo-1594633312681-425c7b97ccd1', tag: 'New arrival', description: 'Easy elegance, from the first meeting to the last light. A relaxed linen shirt and tailored wide-leg trouser, made for moving.', sizes: ['XS', 'S', 'M', 'L', 'XL'], colors: ['Oat', 'Black'], stock: 8, madeToOrder: false },
  { id: 'amara-skirt', name: 'Amara Pleated Skirt', category: 'Skirts', price: 49500, image: 'photo-1583496661160-fb5886a0aaaa', tag: 'Made to order', description: 'Fluid pleats and a considered silhouette bring a little occasion to the everyday. Designed to be worn your way.', sizes: ['XS', 'S', 'M', 'L'], colors: ['Burgundy', 'Sand'], stock: 0, madeToOrder: true },
  { id: 'studio-trouser', name: 'Studio Wide-Leg Trouser', category: 'Trousers', price: 56500, image: 'photo-1509631179647-0177331693ae', tag: 'New arrival', description: 'Thoughtful tailoring with a high rise, clean front and generous drape. The piece you will reach for again and again.', sizes: ['XS', 'S', 'M', 'L', 'XL'], colors: ['Espresso', 'Cream'], stock: 15, madeToOrder: false },
  { id: 'aso-ebi-gown', name: 'The Aso-Ebi Gown', category: 'Dresses', price: 145000, image: 'photo-1566174053879-31528523f8ae', tag: 'Made to order', description: 'A statement in sculptural elegance. Crafted in limited runs for the celebrations that stay with you.', sizes: ['S', 'M', 'L', 'XL'], colors: ['Wine', 'Emerald'], stock: 0, madeToOrder: true },
  { id: 'weekend-set', name: 'Sunday Ease Set', category: 'Two-Piece Sets', price: 74500, image: 'photo-1483985988355-763728e1935b', tag: 'Bestseller', description: 'A soft, considered set for slow mornings and wherever the afternoon takes you. Sold together, styled forever.', sizes: ['XS', 'S', 'M', 'L', 'XL'], colors: ['Butter', 'Terracotta'], stock: 10, madeToOrder: false },
  { id: 'silk-wrap', name: 'Sola Silk Wrap Top', category: 'Ready-to-Wear', price: 42000, image: 'photo-1551163943-3f6a855d1153', tag: 'Limited edition', description: 'A graceful wrap silhouette in a luminous, fluid finish. Beautiful on its own; even better with the matching skirt.', sizes: ['XS', 'S', 'M', 'L'], colors: ['Champagne', 'Black'], stock: 6, madeToOrder: false },
  { id: 'occasion-skirt', name: 'Ọ̀ṣun Occasion Skirt', category: 'Made-to-Order', price: 98000, image: 'photo-1490481651871-ab68de25d43d', tag: 'Made to order', description: 'An expressive, full-length silhouette made individually for you. Allow two to three weeks for its creation.', sizes: ['S', 'M', 'L', 'XL'], colors: ['Gold', 'Burgundy'], stock: 0, madeToOrder: true },
]

const products = productSeed.map((product, index) => ({
  ...product,
  images: [product.image, productSeed[(index + 1) % productSeed.length].image],
}))
const categories = ['All pieces', 'Dresses', 'Skirts', 'Trousers', 'Two-Piece Sets', 'New Arrivals', 'Ready-to-Wear', 'Made-to-Order']
const imageUrl = (image, width = 900) => image?.startsWith('http') || image?.startsWith('/') ? image : `https://images.unsplash.com/${image}?auto=format&fit=crop&w=${width}&q=85`
const money = (amount) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(amount)
const whatsappUrl = (message) => `https://wa.me/${(import.meta.env.VITE_WHATSAPP_NUMBER || '2347011568822').replace(/\D/g, '')}?text=${encodeURIComponent(message)}`
const contactEmail = import.meta.env.VITE_CONTACT_EMAIL || 'hello@bugafashion.com'
const instagramUrl = import.meta.env.VITE_INSTAGRAM_URL || 'https://instagram.com/'

function BrandMark({ light = false }) {
  return <a className={`brand-mark${light ? ' brand-mark-light' : ''}`} href="#home" aria-label="BÙGÀ — Wear Your Confidence">BÙGÀ</a>
}

function ProductCard({ product, onOpen, index }) {
  return (
    <article className="product-card" style={{ '--delay': `${index * 65}ms` }}>
      <button className="product-image-button" onClick={() => onOpen(product)} aria-label={`View ${product.name}`}>
        <img src={imageUrl(product.image, 700)} alt={product.name} loading="lazy" />
        <span className="product-tag">{product.tag}</span>
        <span className="quick-view">Discover piece <span aria-hidden="true">↗</span></span>
      </button>
      <div className="product-meta">
        <div><h3>{product.name}</h3><span>{product.category}</span></div>
        <strong>{money(product.price)}</strong>
      </div>
    </article>
  )
}

function App() {
  const [inventory, setInventory] = useState(products)
  const [cart, setCart] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('buga-cart') || '[]')
      return Array.isArray(saved) ? saved.filter((item) => item && typeof item.id === 'string' && Number.isSafeInteger(item.price) && Number.isInteger(item.quantity) && item.quantity > 0) : []
    } catch { return [] }
  })
  const [activeCategory, setActiveCategory] = useState('All pieces')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('featured')
  const [priceFilter, setPriceFilter] = useState('all')
  const [selected, setSelected] = useState(null)
  const [selectedImage, setSelectedImage] = useState('')
  const [size, setSize] = useState('')
  const [color, setColor] = useState('')
  const [drawer, setDrawer] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [admin, setAdmin] = useState(() => new URLSearchParams(location.search).has('admin'))
  const [accountOpen, setAccountOpen] = useState(false)
  const [accountUser, setAccountUser] = useState(null)
  const [shipping, setShipping] = useState({ lagosFee: 3500, nationalFee: 5000, freeShippingThreshold: 150000 })
  const [checkoutState, setCheckoutState] = useState('')
  const [paymentResult, setPaymentResult] = useState(null)
  const [paymentLoading, setPaymentLoading] = useState(() => {
    const params = new URLSearchParams(location.search)
    return params.get('payment') === 'verify' && Boolean(params.get('reference'))
  })

  useEffect(() => {
    localStorage.setItem('buga-cart', JSON.stringify(cart))
  }, [cart])

  useEffect(() => {
    let active = true
    fetch('/api/auth/me').then((response) => response.ok ? response.json() : null)
      .then((data) => { if (active) setAccountUser(data?.user || null) })
      .catch(() => {})
    return () => { active = false }
  }, [])

  useEffect(() => {
    fetch('/api/products').then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (!Array.isArray(data)) return
        setInventory(data)
        const available = new Map(data.map((product) => [product.id, product]))
        setCart((current) => current.map((item) => {
          const product = available.get(item.id)
          if (!product) return { ...item, unavailable: true, maxQuantity: 0 }
          return {
            ...item,
            name: product.name,
            price: product.price,
            image: product.image,
            madeToOrder: product.madeToOrder,
            maxQuantity: product.madeToOrder ? 10 : product.stock,
            unavailable: false,
          }
        }))
      })
      .catch(() => setNotice('Live catalog is unavailable. Showing the sample collection for now.'))
    fetch('/api/shipping').then((response) => response.ok ? response.json() : null)
      .then((data) => { if (data) setShipping(data) })
      .catch(() => setNotice('Delivery estimates could not be loaded. Please try again later.'))
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (params.get('payment') !== 'verify' || !params.get('reference')) return
    fetch(`/api/payments/verify?reference=${encodeURIComponent(params.get('reference'))}`)
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'We could not verify your payment.')
        setPaymentResult(data)
        if (data.status === 'success') setCart([])
      })
      .catch((error) => setPaymentResult({ status: 'failed', error: error.message, reference: params.get('reference') }))
      .finally(() => {
        setPaymentLoading(false)
        window.history.replaceState({}, '', window.location.pathname)
      })
  }, [])

  const filtered = useMemo(() => {
    let result = inventory.filter((product) => {
      const categoryMatch = activeCategory === 'All pieces'
        || (activeCategory === 'New Arrivals' ? product.tag.toLowerCase().includes('new')
          : activeCategory === 'Made-to-Order' ? product.madeToOrder
            : activeCategory === 'Ready-to-Wear' ? !product.madeToOrder
              : product.category === activeCategory)
      const priceMatch = priceFilter === 'all' || product.price <= Number(priceFilter)
      return categoryMatch && priceMatch && `${product.name} ${product.category}`.toLowerCase().includes(query.toLowerCase())
    })
    if (sort === 'price-low') result = [...result].sort((a, b) => a.price - b.price)
    if (sort === 'price-high') result = [...result].sort((a, b) => b.price - a.price)
    if (sort === 'newest') result = [...result].reverse()
    return result
  }, [activeCategory, inventory, priceFilter, query, sort])
  const itemCount = cart.reduce((total, item) => total + item.quantity, 0)
  const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0)
  const unavailableCart = cart.some((item) => !item.madeToOrder && item.quantity > (item.maxQuantity ?? 10))
  const shippingFee = subtotal >= shipping.freeShippingThreshold ? 0 : checkoutState.trim().toLowerCase() === 'lagos' ? shipping.lagosFee : shipping.nationalFee

  function addToCart(product, selectedSize, selectedColor, buyNow = false) {
    if (!selectedSize) { setNotice('Please select your size first.'); return }
    const key = `${product.id}-${selectedSize}-${selectedColor}`
    const existing = cart.find((item) => item.key === key)
    const maxQuantity = product.madeToOrder ? 10 : product.stock
    if (existing && existing.quantity >= maxQuantity) { setNotice('That is the full available quantity for this piece.'); return }
    if (!existing && maxQuantity < 1) { setNotice('This piece is currently unavailable.'); return }
    setCart((current) => {
      const found = current.find((item) => item.key === key)
      if (found) return current.map((item) => item.key === key ? { ...item, quantity: item.quantity + 1 } : item)
      return [...current, { key, id: product.id, name: product.name, price: product.price, image: product.image, size: selectedSize, color: selectedColor, quantity: 1, madeToOrder: product.madeToOrder, maxQuantity }]
    })
    setNotice(`${product.name} added to your bag.`)
    setSelected(null)
    setDrawer(buyNow ? 'checkout' : 'cart')
  }

  function changeQuantity(key, amount) {
    setCart((current) => current.map((item) => item.key === key ? { ...item, quantity: item.quantity + amount } : item).filter((item) => item.quantity > 0))
  }

  async function submitNewsletter(event) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    if (!form.get('consent')) { setNotice('Please consent to receive our occasional notes.'); return }
    setBusy(true)
    try {
      const response = await fetch('/api/newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: form.get('email'), consent: true }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Please try again.')
      formElement.reset()
      setNotice('You’re on the list. Look out for a note from us.')
    } catch (error) { setNotice(error.message) } finally { setBusy(false) }
  }

  async function submitCheckout(event) {
    event.preventDefault()
    if (unavailableCart) { setCheckoutError('One or more pieces in your bag are unavailable or exceed current stock. Update your bag and try again.'); return }
    setBusy(true)
    setCheckoutError('')
    const form = Object.fromEntries(new FormData(event.currentTarget))
    try {
      const response = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customer: form, items: cart }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'We could not start checkout.')
      location.assign(data.authorization_url)
    } catch (error) { setCheckoutError(error.message) } finally { setBusy(false) }
  }

  async function submitContact(event) {
    event.preventDefault()
    setBusy(true)
    try {
      const formElement = event.currentTarget
      const form = Object.fromEntries(new FormData(formElement))
      const response = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not send your message.')
      formElement.reset()
      setNotice('Thank you. Your message is with our team.')
      setDrawer('')
    } catch (error) { setNotice(error.message) } finally { setBusy(false) }
  }

  function openProduct(product) {
    setSelected(product)
    setSelectedImage(product.images?.[0] || product.image)
    setSize('')
    setColor(product.colors?.[0] || '')
    setNotice('')
  }

  return (
    <div id="home">
      <div className="announcement">Complimentary Lagos delivery on orders over {money(shipping.freeShippingThreshold)} <span>—</span> <a href="#delivery">Discover delivery</a></div>
      <header className="site-header">
        <button className="mobile-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle menu">{mobileMenu ? '×' : '☰'}</button>
        <nav className={`main-nav${mobileMenu ? ' is-open' : ''}`} aria-label="Main navigation">
          <a href="#shop" onClick={() => setMobileMenu(false)}>Shop</a>
          <a href="#story" onClick={() => setMobileMenu(false)}>Our story</a>
          <a href="#delivery" onClick={() => setMobileMenu(false)}>Delivery</a>
          <a href="#contact" onClick={() => { setMobileMenu(false); setDrawer('contact') }}>Contact</a>
        </nav>
        <BrandMark />
        <div className="header-actions">
          <button className="search-trigger" onClick={() => document.getElementById('product-search')?.focus()} aria-label="Search">Search <span>⌕</span></button>
          <button className="account-trigger" onClick={() => setAccountOpen(true)} aria-label={accountUser ? `Account for ${accountUser.name}` : 'Create or sign in to your account'}>{accountUser ? accountUser.name.split(' ')[0] : 'Account'}</button>
          <button className="bag-trigger" onClick={() => setDrawer('cart')} aria-label={`Shopping bag, ${itemCount} items`}>Bag <span>({itemCount})</span></button>
        </div>
      </header>

      <main>
        <section className="hero">
          <img className="hero-photo" src={imageUrl('photo-1539109136881-3be0616acf4b', 2000)} alt="A woman in a flowing, elegant outfit" />
          <div className="hero-shade" />
          <div className="hero-copy">
            <p className="eyebrow hero-eyebrow">Designed in Lagos · Made for everywhere</p>
            <h1>Wear your<br /><em>confidence.</em></h1>
            <p className="hero-description">Clothing for the woman who knows that the most beautiful thing she can wear is herself.</p>
            <div className="hero-ctas"><a className="button button-light" href="#shop">Shop the collection <span>↗</span></a><a className="hero-link" href="#story">The BÙGÀ story <span>↓</span></a></div>
          </div>
          <div className="hero-caption"><span>01 / 04</span><span>THE EVERYDAY ICONS — SS/26</span></div>
          <div className="hero-side-note">A LITTLE MORE YOU, EVERY DAY.</div>
        </section>

        <section className="promise-strip" aria-label="Our promise">
          <span>Considered in every detail</span><i>✳</i><span>Rooted in Lagos</span><i>✳</i><span>Made to move with you</span><i>✳</i><span>Confidence, always</span>
        </section>

        <section className="collection-section" id="shop">
          <div className="section-heading">
            <div><p className="eyebrow">The BÙGÀ wardrobe</p><h2>Pieces to feel<br /><em>like yourself in.</em></h2></div>
            <p className="section-intro">Thoughtfully made, beautifully lived in. Meet the pieces you'll keep coming back to.</p>
          </div>
          <div className="shop-tools">
            <div className="category-list" role="group" aria-label="Filter by category">
              {categories.map((category) => <button key={category} className={activeCategory === category ? 'active' : ''} onClick={() => setActiveCategory(category)}>{category}</button>)}
            </div>
            <div className="shop-controls">
              <label className="search-box"><span>⌕</span><input id="product-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find your piece" aria-label="Search products" /><button onClick={() => setQuery('')} aria-label="Clear search">{query ? '×' : ''}</button></label>
              <select aria-label="Filter by price" value={priceFilter} onChange={(event) => setPriceFilter(event.target.value)}><option value="all">Any price</option><option value="50000">Under ₦50,000</option><option value="75000">Under ₦75,000</option><option value="100000">Under ₦100,000</option></select>
              <select aria-label="Sort products" value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Featured</option><option value="newest">New arrivals</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select>
            </div>
          </div>
          {filtered.length ? <div className="product-grid">{filtered.map((product, index) => <ProductCard key={product.id} product={product} onOpen={openProduct} index={index} />)}</div> : <div className="empty-search">Nothing here just yet. Try another search or category.</div>}
          <div className="centered-link"><a href="#shop" onClick={() => { setActiveCategory('All pieces'); setQuery('') }}>Discover all pieces <span>↗</span></a></div>
        </section>

        <section className="campaign">
          <div className="campaign-photo"><img src={imageUrl('photo-1529139574466-a303027c1d8b', 1200)} alt="New-season BÙGÀ styling" loading="lazy" /></div>
          <div className="campaign-copy"><p className="eyebrow">A new point of view</p><h2>For the days<br />that become<br /><em>your stories.</em></h2><p>Meet the new-season edit: expressive shapes, beautiful details, and room to be entirely yourself.</p><a className="button button-dark" href="#shop" onClick={() => setActiveCategory('New Arrivals')}>Explore new arrivals <span>↗</span></a><span className="campaign-index">THE NEW SEASON · 2026</span></div>
        </section>

        <section className="values-section" id="story">
          <div className="values-image"><img src={imageUrl('photo-1524504388940-b1c1722653e1', 1100)} alt="A portrait celebrating individual style" loading="lazy" /></div>
          <div className="values-copy"><p className="eyebrow">A note from BÙGÀ</p><h2>Clothes should<br />feel like <em>you.</em></h2><p>BÙGÀ began with a simple feeling: getting dressed should bring you closer to yourself. From our home in Lagos, we create pieces that honour individuality, celebrate craft, and give confidence a place to begin.</p><p>Not a uniform. Not someone else's idea of beautiful. Just considered clothing, made for your life and the way you choose to live it.</p><a className="text-link" href="#contact" onClick={() => setDrawer('contact')}>A little more about us <span>↗</span></a></div>
        </section>

        <section className="made-section">
          <div><p className="eyebrow">Made for you, not the moment</p><h2>Some things are<br />worth <em>waiting for.</em></h2><p>Our made-to-order pieces are created especially for you in Lagos. Thoughtful by nature, personal by design. Please allow 2–3 weeks for your piece to be made, then 2–5 days for delivery.</p><a className="text-link" href="#shop" onClick={() => setActiveCategory('Made-to-Order')}>Explore made to order <span>↗</span></a></div>
          <img src={imageUrl('photo-1525507119028-ed4c629a60a3', 1050)} alt="Detailed fabric and thoughtful tailoring" loading="lazy" />
          <span className="made-caption">MADE SLOWLY. WORN OFTEN.</span>
        </section>

        <section className="delivery-section" id="delivery"><p className="eyebrow">Thoughtful from start to finish</p><h2>Good things, <em>on their way.</em></h2><div className="delivery-columns"><article><span>01</span><h3>In Lagos</h3><p>{money(shipping.lagosFee)} delivery. Usually with you in 1–3 business days. Complimentary delivery over {money(shipping.freeShippingThreshold)}.</p></article><article><span>02</span><h3>Across Nigeria</h3><p>From {money(shipping.nationalFee)} depending on destination. Allow 3–7 business days after your order is ready.</p></article><article><span>03</span><h3>Made-to-order</h3><p>Each piece takes 2–3 weeks to create, then ships with the same care. We will keep you updated.</p></article><article><span>04</span><h3>A considered return</h3><p>Unworn ready-to-wear pieces can be exchanged within 7 days of delivery. Made-to-order pieces are final sale.</p></article></div>{shipping.deliveryPolicy && <p className="delivery-policy">{shipping.deliveryPolicy}</p>}</section>

        <section className="newsletter">
          <p className="eyebrow">A note from BÙGÀ</p><h2>A little more <em>you.</em></h2><p>New pieces, thoughtful stories, and a little inspiration for getting dressed. From us, only when we have something worth saying.</p>
          <form onSubmit={submitNewsletter} className="newsletter-form"><label className="visually-hidden" htmlFor="newsletter-email">Your email address</label><input id="newsletter-email" name="email" type="email" placeholder="Your email address" required /><button disabled={busy}>{busy ? 'Joining…' : 'Count me in'} <span>↗</span></button><label className="consent"><input type="checkbox" name="consent" required /> <span>I agree to receive occasional BÙGÀ emails. Unsubscribe whenever you like.</span></label></form>
        </section>
      </main>

      <footer className="site-footer" id="contact">
        <div className="footer-main"><div className="footer-brand"><BrandMark light /><p>Wear your confidence.<br />Designed in Lagos, for everywhere.</p><a className="footer-social" href={instagramUrl} target="_blank" rel="noreferrer">Instagram ↗</a></div><div className="footer-links"><div><span className="footer-label">Explore</span><a href="#shop">Shop all</a><a href="#shop" onClick={() => setActiveCategory('New Arrivals')}>New arrivals</a><a href="#story">Our story</a><a href="#delivery">Delivery & returns</a></div><div><span className="footer-label">Say hello</span><a href={`mailto:${contactEmail}`}>{contactEmail}</a><a href={whatsappUrl('Hello BÙGÀ, I would love to know more.')} target="_blank" rel="noreferrer">WhatsApp us ↗</a><button onClick={() => setDrawer('contact')}>Send a message</button></div></div></div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} BÙGÀ. Made with intention in Lagos.</span><span>Privacy · Terms</span><a href="?admin=1">Studio access</a></div>
      </footer>

      <a className="whatsapp-float" href={whatsappUrl('Hello BÙGÀ, I would love to know more.')} target="_blank" rel="noreferrer" aria-label="Chat with BÙGÀ on WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.52 3.48A11.83 11.83 0 0 0 12.1 0C5.55 0 .22 5.32.22 11.88c0 2.1.55 4.15 1.6 5.96L.12 24l6.3-1.65a11.9 11.9 0 0 0 5.68 1.45h.01c6.55 0 11.88-5.33 11.88-11.89a11.8 11.8 0 0 0-3.47-8.43ZM12.1 21.78a9.9 9.9 0 0 1-5.04-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.85 9.85 0 1 1 8.38 4.63Zm5.41-7.38c-.3-.15-1.76-.87-2.03-.97-.28-.1-.48-.15-.68.15-.2.3-.78.97-.95 1.17-.18.2-.35.22-.65.07-.3-.15-1.25-.46-2.39-1.47-.88-.78-1.47-1.75-1.64-2.05-.18-.3-.02-.46.13-.61.13-.13.3-.35.45-.53.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.68-1.63-.93-2.23-.24-.58-.49-.5-.68-.51h-.58c-.2 0-.53.07-.8.37-.27.3-1.05 1.03-1.05 2.5s1.08 2.9 1.23 3.1c.15.2 2.12 3.24 5.14 4.54.72.31 1.28.5 1.72.64.73.23 1.4.2 1.92.12.59-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.18-1.42-.08-.13-.28-.2-.58-.35Z" /></svg></a>

      {notice && <div className="toast-message" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}
      {(paymentLoading || paymentResult) && <div className="modal-backdrop"><section className="payment-result" role="dialog" aria-modal="true" aria-labelledby="payment-title">      {paymentLoading ? <><div className="payment-spinner" /><p className="eyebrow">One moment</p><h2 id="payment-title">Confirming your payment</h2><p>Please keep this page open while we securely confirm your order.</p></> : paymentResult.status === 'success' ? <><p className="eyebrow">Thank you, {paymentResult.customer_name}</p><h2 id="payment-title">A lovely choice.</h2><p>Your payment is confirmed. Your order number is <strong>{paymentResult.order_number}</strong>. We will send the details to your email.</p><button className="button button-dark" onClick={() => setPaymentResult(null)}>Continue exploring <span>↗</span></button></> : <><p className="eyebrow">Payment update</p><h2 id="payment-title">Not quite confirmed.</h2><p>{paymentResult.error}</p><a className="button button-dark" href={whatsappUrl(`Hello BÙGÀ, please help me with my payment. Reference: ${paymentResult.reference || 'not shown'}.`)} target="_blank" rel="noreferrer">Contact us on WhatsApp <span>↗</span></a><button className="payment-dismiss" onClick={() => setPaymentResult(null)}>Return to the store</button></>}</section></div>}

      {selected && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null) }}><section className="product-modal" role="dialog" aria-modal="true" aria-label={selected.name}><button className="close-button" onClick={() => setSelected(null)} aria-label="Close">×</button><div className="modal-image"><img src={imageUrl(selectedImage || selected.image, 1100)} alt={selected.name} />{selected.images?.length > 1 && <div className="modal-thumbnails">{selected.images.map((image) => <button key={image} className={selectedImage === image ? 'active' : ''} onClick={() => setSelectedImage(image)} aria-label={`View another image of ${selected.name}`}><img src={imageUrl(image, 140)} alt="" /></button>)}</div>}</div><div className="modal-details"><p className="eyebrow">{selected.madeToOrder ? 'Made to order · 2–3 weeks' : 'Ready to wear · Ships in 1–3 days'}</p><h2>{selected.name}</h2><strong className="modal-price">{money(selected.price)}</strong><p>{selected.description}</p><p className="stock-note">{selected.madeToOrder ? 'Made especially for you in Lagos.' : `${selected.stock} pieces available · Ready to ship`}</p><div className="option-label">Size <span>{size || 'Please select'}</span><button className="size-guide" onClick={() => setNotice('For a fit recommendation, message us on WhatsApp.')}>Size guide</button></div><div className="size-options">{selected.sizes.map((option) => <button key={option} className={size === option ? 'chosen' : ''} onClick={() => { setSize(option); setNotice('') }}>{option}</button>)}</div><div className="option-label">Colour <span>{color}</span></div><div className="color-options">{selected.colors?.map((option) => <button key={option} className={color === option ? 'chosen' : ''} onClick={() => setColor(option)}>{option}</button>)}</div><div className="product-actions"><button className="button button-dark add-button" onClick={() => addToCart(selected, size, color)}>Add to bag <span>{money(selected.price)}</span></button><button className="buy-now-button" onClick={() => addToCart(selected, size, color, true)}>Buy now ↗</button></div><a className="product-help" href={whatsappUrl(`Hello BÙGÀ, I have a question about ${selected.name}.`)} target="_blank" rel="noreferrer">Questions about this piece? Ask us on WhatsApp ↗</a></div></section></div>}

      {drawer && <div className="drawer-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) { setDrawer(''); setCheckoutError('') } }}><aside className="side-drawer" role="dialog" aria-modal="true" aria-label={drawer === 'cart' ? 'Shopping bag' : 'Contact BÙGÀ'}><div className="drawer-heading"><div><p className="eyebrow">{drawer === 'cart' ? 'Your selection' : 'We would love to hear from you'}</p><h2>{drawer === 'cart' ? `Your bag (${itemCount})` : 'Say hello.'}</h2></div><button className="close-button" onClick={() => setDrawer('')} aria-label="Close">×</button></div>
        {drawer === 'cart' ? <>{cart.length ? <><div className="cart-items">{cart.map((item) => <article className="cart-item" key={item.key}><img src={imageUrl(item.image, 220)} alt="" /><div className="cart-item-info"><h3>{item.name}</h3><p>{item.color} · {item.size}{item.madeToOrder ? ' · Made to order' : ''}</p><div className="quantity-control"><button onClick={() => changeQuantity(item.key, -1)} aria-label="Decrease quantity">−</button><span>{item.quantity}</span><button onClick={() => changeQuantity(item.key, 1)} disabled={item.quantity >= (item.maxQuantity || 10)} aria-label="Increase quantity">+</button></div></div><strong>{money(item.price * item.quantity)}</strong></article>)}</div><div className="cart-summary"><p><span>Subtotal</span><strong>{money(subtotal)}</strong></p><p className="shipping-note">Delivery is calculated at checkout. Complimentary Lagos delivery over {money(shipping.freeShippingThreshold)}.</p><button className="button button-dark checkout-button" onClick={() => setDrawer('checkout')}>Continue to checkout <span>↗</span></button><a className="continue-shopping" href="#shop" onClick={() => setDrawer('')}>Continue discovering</a></div></> : <div className="empty-cart"><span>✳</span><h3>A little room for something lovely.</h3><p>Your bag is waiting for its first piece.</p><a href="#shop" className="button button-dark" onClick={() => setDrawer('')}>Explore the collection</a></div>}</>
          : drawer === 'checkout' ? <form className="checkout-form" onSubmit={submitCheckout}><p className="checkout-intro">Your pieces are almost on their way. Add your delivery details to continue to secure payment.</p><div className="checkout-items">{cart.map((item) => <p key={item.key}><span>{item.name} · {item.size} × {item.quantity}</span><strong>{money(item.price * item.quantity)}</strong></p>)}<p><span>Subtotal</span><strong>{money(subtotal)}</strong></p><p><span>Delivery {checkoutState ? `· ${checkoutState}` : '· estimate'}</span><strong>{shippingFee ? money(shippingFee) : 'Complimentary'}</strong></p><p className="checkout-total"><span>Total</span><strong>{money(subtotal + shippingFee)}</strong></p></div><label>Full name<input name="name" autoComplete="name" required maxLength="120" /></label><label>Email address<input name="email" type="email" autoComplete="email" required maxLength="254" /></label><label>Phone number<input name="phone" type="tel" autoComplete="tel" required maxLength="24" /></label><label>Delivery address<textarea name="address" autoComplete="street-address" rows="2" required maxLength="400" /></label><div className="checkout-row"><label>State<input name="state" value={checkoutState} onChange={(event) => setCheckoutState(event.target.value)} required maxLength="80" /></label><label>City<input name="city" required maxLength="80" /></label></div><label>Order notes <span className="optional">(optional)</span><textarea name="notes" rows="2" maxLength="500" /></label>{checkoutError && <p className="form-error" role="alert">{checkoutError}</p>}<button disabled={busy || !cart.length} className="button button-dark checkout-button">{busy ? 'Preparing secure checkout…' : 'Continue to secure payment'} <span>↗</span></button><p className="secure-note">Secure payment powered by Paystack. BÙGÀ never sees or stores your card details.</p></form>
            : <form className="checkout-form contact-form" onSubmit={submitContact}><p className="checkout-intro">Our Lagos team is here to help with a fitting question, an order, or anything else.</p><label>Your name<input name="name" required maxLength="120" /></label><label>Email address<input name="email" type="email" required maxLength="254" /></label><label>Your message<textarea name="message" rows="5" required maxLength="2000" /></label><button disabled={busy} className="button button-dark checkout-button">{busy ? 'Sending…' : 'Send your message'} <span>↗</span></button><a className="text-link" href={whatsappUrl('Hello BÙGÀ')} target="_blank" rel="noreferrer">Prefer WhatsApp? Start a conversation ↗</a></form>}</aside></div>}

      {accountOpen && <AccountPanel currentUser={accountUser} onClose={() => setAccountOpen(false)} onUserChange={setAccountUser} />}
      {admin && <AdminPanel onClose={() => setAdmin(false)} onProducts={setInventory} />}
    </div>
  )
}

function AccountPanel({ currentUser, onClose, onUserChange }) {
  const [mode, setMode] = useState('register')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setLoading(true)
    setMessage('')
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mode === 'register' ? { name, email, password } : { email, password }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not complete your request.')
      onUserChange(data.user)
      setPassword('')
      setMessage(mode === 'register' ? 'Your account is ready.' : 'You are signed in.')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  async function signOut() {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' })
      if (!response.ok) throw new Error('Could not sign out. Please try again.')
      onUserChange(null)
      setMode('login')
      setMessage('You are signed out.')
    } catch (error) { setMessage(error.message) }
  }

  return (
    <div className="account-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="account-panel" role="dialog" aria-modal="true" aria-labelledby="account-title">
        <button className="close-button" onClick={onClose} aria-label="Close account">×</button>
        <p className="eyebrow">BÙGÀ account</p>
        <h2 id="account-title">{currentUser ? `Welcome, ${currentUser.name.split(' ')[0]}.` : mode === 'register' ? 'Make yourself at home.' : 'Welcome back.'}</h2>
        {currentUser ? (
          <div className="account-signed-in">
            <p>You’re signed in as <strong>{currentUser.email}</strong>.</p>
            <p>Your account is ready for your next BÙGÀ find.</p>
            <button className="button button-dark" onClick={signOut}>Sign out</button>
          </div>
        ) : (
          <>
            <p className="account-intro">{mode === 'register' ? 'Create an account to make your next visit feel like yours.' : 'Sign in to your BÙGÀ account.'}</p>
            <form className="checkout-form account-form" onSubmit={submit}>
              {mode === 'register' && <label>Your name<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required maxLength="120" /></label>}
              <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength="254" /></label>
              <label>Password<input type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} required minLength="10" maxLength="128" /></label>
              {mode === 'register' && <p className="password-note">Use at least 10 characters.</p>}
              <button className="button button-dark" disabled={loading}>{loading ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}</button>
            </form>
            <button className="account-switch" onClick={() => { setMode(mode === 'register' ? 'login' : 'register'); setMessage('') }}>
              {mode === 'register' ? 'Already have an account? Sign in' : 'New to BÙGÀ? Create an account'}
            </button>
          </>
        )}
        {message && <p className={message.startsWith('Your account') || message.startsWith('You are signed') ? 'account-message' : 'form-error'} role="status">{message}</p>}
      </section>
    </div>
  )
}

function AdminPanel({ onClose, onProducts }) {
  const [token, setToken] = useState(sessionStorage.getItem('buga-admin') || '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [orders, setOrders] = useState([])
  const [catalog, setCatalog] = useState([])
  const [stats, setStats] = useState(null)
  const [shippingSettings, setShippingSettings] = useState({ lagosFee: 3500, nationalFee: 5000, freeShippingThreshold: 150000, deliveryPolicy: '' })
  const [editingId, setEditingId] = useState('')
  const [message, setMessage] = useState('')
  const [adminName, setAdminName] = useState('Yetty')
  const [loading, setLoading] = useState(false)
  const emptyProduct = { name: '', category: 'Dresses', price: '', sizes: 'S, M, L', colors: 'Black, Cream', stock: '0', description: '', images: [], tag: 'New arrival', madeToOrder: false }
  const [form, setForm] = useState(emptyProduct)

  const adminFetch = useCallback(async (path, options = {}) => {
    const response = await fetch(`/api/admin${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } })
    if (response.status === 204) return null
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Request failed.')
    return data
  }, [])

  async function login(event) {
    event.preventDefault()
    setLoading(true)
    try {
      const response = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not sign in.')
      setToken('authenticated'); sessionStorage.setItem('buga-admin', '1')
      setAdminName(data.name || 'Admin')
      setMessage('Signed in securely.')
    } catch (error) { setMessage(error.message) } finally { setLoading(false) }
  }

  useEffect(() => {
    if (!token) return
    Promise.all([adminFetch('/orders'), adminFetch('/products'), adminFetch('/stats'), adminFetch('/settings')]).then(([orderData, productData, statsData, settingsData]) => {
      setOrders(orderData)
      setCatalog(productData.filter((product) => product.active !== false))
      onProducts(productData.filter((product) => product.active !== false))
      setStats(statsData)
      setShippingSettings(settingsData)
    }).catch((error) => { setMessage(error.message); setToken(''); sessionStorage.removeItem('buga-admin') })
  }, [adminFetch, onProducts, token])

  async function createProduct(event) {
    event.preventDefault()
    if (!form.images.length) { setMessage('Upload at least one product image before saving.'); return }
    try {
      const payload = { ...form, price: Number(form.price), stock: Number(form.stock), sizes: form.sizes.split(',').map((item) => item.trim()).filter(Boolean), colors: form.colors.split(',').map((item) => item.trim()).filter(Boolean) }
      const product = await adminFetch(editingId ? `/products/${editingId}` : '/products', { method: editingId ? 'PUT' : 'POST', body: JSON.stringify(payload) })
      setCatalog((current) => [...current.filter((item) => item.id !== product.id), product])
      onProducts((current) => [...current.filter((item) => item.id !== product.id), product])
      setMessage(editingId ? 'Product updated.' : 'Product created.')
      setEditingId('')
      setForm(emptyProduct)
    } catch (error) { setMessage(error.message) }
  }

  async function uploadImages(event) {
    const files = Array.from(event.currentTarget.files)
    event.currentTarget.value = ''
    if (!files.length) return
    if (files.length + form.images.length > 8) { setMessage('A product can have up to 8 images. Remove or select fewer files.'); return }
    const body = new FormData()
    files.forEach((file) => body.append('images', file))
    try {
      const response = await fetch('/api/admin/uploads', { method: 'POST', body })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Image upload failed.')
      setForm((current) => ({ ...current, images: [...current.images, ...data.images] }))
      setMessage(`${data.images.length} product image${data.images.length === 1 ? '' : 's'} uploaded.`)
    } catch (error) { setMessage(error.message) }
  }

  function editProduct(product) {
    setEditingId(product.id)
    setForm({ name: product.name, category: product.category, price: String(product.price), sizes: product.sizes.join(', '), colors: product.colors.join(', '), stock: String(product.stock), description: product.description, images: product.images || [], tag: product.tag || 'New arrival', madeToOrder: product.madeToOrder })
    setMessage(`Editing ${product.name}.`)
  }

  async function deleteProduct(product) {
    if (!window.confirm(`Archive ${product.name} from the storefront?`)) return
    try {
      await adminFetch(`/products/${product.id}`, { method: 'DELETE' })
      setCatalog((current) => current.filter((item) => item.id !== product.id))
      onProducts((current) => current.filter((item) => item.id !== product.id))
      if (editingId === product.id) { setEditingId(''); setForm(emptyProduct) }
      setMessage(`${product.name} archived.`)
    } catch (error) { setMessage(error.message) }
  }

  async function saveShipping(event) {
    event.preventDefault()
    try {
      const saved = await adminFetch('/settings', { method: 'PUT', body: JSON.stringify({ ...shippingSettings, lagosFee: Number(shippingSettings.lagosFee), nationalFee: Number(shippingSettings.nationalFee), freeShippingThreshold: Number(shippingSettings.freeShippingThreshold) }) })
      setShippingSettings(saved)
      setMessage('Delivery settings updated.')
    } catch (error) { setMessage(error.message) }
  }

  async function logout() {
    try { await adminFetch('/logout', { method: 'POST' }) } catch (error) { setMessage(error.message) }
    setToken('')
    sessionStorage.removeItem('buga-admin')
  }

  async function updateStatus(order, status) {
    try {
      const updated = await adminFetch(`/orders/${order.id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
      setOrders((current) => current.map((item) => item.id === order.id ? updated : item))
    } catch (error) { setMessage(error.message) }
  }

  return (
    <div className="admin-backdrop">
      <section className="admin-panel">
        <div className="admin-heading">
          <div><p className="eyebrow">BÙGÀ studio</p><h2>{adminName} · Store management</h2></div>
          <button className="close-button" onClick={onClose} aria-label="Close admin">×</button>
        </div>
        {!token ? (
          <form className="checkout-form admin-login" onSubmit={login}>
            <p className="checkout-intro">Sign in with the admin credentials configured on your server.</p>
            <label>Admin email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
            <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
            <button className="button button-dark" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
            {message && <p className="form-error" role="alert">{message}</p>}
          </form>
        ) : (
          <>
            {stats && <div className="admin-stats">
              <article><span>Paid orders</span><strong>{stats.paidOrders}</strong></article>
              <article><span>Sales to date</span><strong>{money(stats.revenueKobo / 100)}</strong></article>
              <article><span>Active pieces</span><strong>{stats.activeProducts}</strong></article>
              <article><span>Low stock</span><strong>{stats.lowStock}</strong></article>
              <article><span>Subscribers</span><strong>{stats.subscribers}</strong></article>
            </div>}
            <div className="admin-content">
              <section>
                <div className="admin-section-title"><h3>Orders <span>{orders.length}</span></h3></div>
                {orders.length ? <div className="admin-orders">{orders.map((order) => (
                  <article key={order.id}>
                    <div><strong>{order.order_number}</strong><p>{order.customer_name} · {money(order.amount_kobo / 100)}</p><small>{order.customer_email} · {order.customer_phone}<br />{order.address}, {order.city}, {order.state}</small><p className="admin-order-items">{order.items.map((item) => `${item.quantity} × ${item.name} (${item.size}, ${item.color})`).join(' · ')}</p>{order.notes && <small>Note: {order.notes}</small>}</div>
                    <select value={order.status} onChange={(event) => updateStatus(order, event.target.value)} aria-label={`Status for ${order.order_number}`}>
                      {['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'payment_failed', 'payment_review'].map((status) => <option key={status}>{status}</option>)}
                    </select>
                  </article>
                ))}</div> : <p className="admin-empty">New orders will appear here after payment.</p>}
              </section>
              <section>
                <div className="admin-section-title"><h3>{editingId ? 'Edit a product' : 'Add a product'}</h3>{editingId && <button className="admin-cancel-edit" onClick={() => { setEditingId(''); setForm(emptyProduct) }}>Cancel edit</button>}</div>
                <form className="admin-product-form" onSubmit={createProduct}>
                  <label>Product name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required maxLength="120" /></label>
                  <div className="checkout-row">
                    <label>Category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{['Dresses', 'Skirts', 'Trousers', 'Two-Piece Sets', 'Ready-to-Wear', 'Made-to-Order'].map((category) => <option key={category}>{category}</option>)}</select></label>
                    <label>Price (₦)<input type="number" min="1" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} required /></label>
                  </div>
                  <label>Product label<input value={form.tag} onChange={(event) => setForm({ ...form, tag: event.target.value })} maxLength="50" required /></label>
                  <label>Description<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required maxLength="3000" /></label>
                  <label>Product images (JPEG, PNG or WebP; up to 8, 5 MB each)<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={uploadImages} /></label>
                  {!!form.images.length && <div className="admin-image-previews">{form.images.map((image) => <div className="admin-image-preview" key={image}><img src={imageUrl(image, 120)} alt="Product upload preview" /><button type="button" onClick={() => setForm((current) => ({ ...current, images: current.images.filter((item) => item !== image) }))} aria-label="Remove image">×</button></div>)}</div>}
                  <div className="checkout-row">
                    <label>Sizes<input value={form.sizes} onChange={(event) => setForm({ ...form, sizes: event.target.value })} /></label>
                    <label>Colours<input value={form.colors} onChange={(event) => setForm({ ...form, colors: event.target.value })} /></label>
                  </div>
                  <div className="checkout-row">
                    <label>Stock<input type="number" min="0" value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} /></label>
                    <label className="admin-checkbox"><input type="checkbox" checked={form.madeToOrder} onChange={(event) => setForm({ ...form, madeToOrder: event.target.checked })} /> Made to order</label>
                  </div>
                  <button className="button button-dark">{editingId ? 'Save changes' : 'Create product'}</button>
                </form>
                <div className="admin-product-list"><div className="admin-section-title"><h3>Product inventory <span>{catalog.length}</span></h3></div>
                  {catalog.map((product) => <article key={product.id}><div><strong>{product.name}</strong><small>{money(product.price)} · {product.madeToOrder ? 'Made to order' : `${product.stock} in stock`}</small></div><button onClick={() => editProduct(product)}>Edit</button><button onClick={() => deleteProduct(product)}>Archive</button></article>)}
                </div>
              </section>
            </div>
            <section className="admin-shipping">
              <div className="admin-section-title"><h3>Delivery settings</h3></div>
              <form className="admin-shipping-form" onSubmit={saveShipping}>
                <div className="checkout-row">
                  <label>Lagos delivery fee (₦)<input type="number" min="0" value={shippingSettings.lagosFee} onChange={(event) => setShippingSettings({ ...shippingSettings, lagosFee: event.target.value })} /></label>
                  <label>Other-state fee (₦)<input type="number" min="0" value={shippingSettings.nationalFee} onChange={(event) => setShippingSettings({ ...shippingSettings, nationalFee: event.target.value })} /></label>
                  <label>Free delivery from (₦)<input type="number" min="0" value={shippingSettings.freeShippingThreshold} onChange={(event) => setShippingSettings({ ...shippingSettings, freeShippingThreshold: event.target.value })} /></label>
                </div>
                <label>Delivery policy<textarea value={shippingSettings.deliveryPolicy} onChange={(event) => setShippingSettings({ ...shippingSettings, deliveryPolicy: event.target.value })} maxLength="1200" /></label>
                <button className="button button-dark">Save delivery settings</button>
              </form>
            </section>
            <button className="admin-logout" onClick={logout}>Sign out</button>
            {message && <p className="admin-message" role="status">{message}</p>}
          </>
        )}
      </section>
    </div>
  )
}

export default App
