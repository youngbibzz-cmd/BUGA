import 'dotenv/config'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import Database from 'better-sqlite3'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import nodemailer from 'nodemailer'
import multer from 'multer'
import { fileTypeFromBuffer } from 'file-type'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const databasePath = path.resolve(root, process.env.DATABASE_PATH || 'data/buga.sqlite')
fs.mkdirSync(path.dirname(databasePath), { recursive: true })
const uploadDirectory = path.resolve(root, process.env.UPLOADS_DIR || 'public/uploads')
fs.mkdirSync(uploadDirectory, { recursive: true })
const db = new Database(databasePath)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, price INTEGER NOT NULL,
    description TEXT NOT NULL, images TEXT NOT NULL DEFAULT '[]', sizes TEXT NOT NULL DEFAULT '[]',
    colors TEXT NOT NULL DEFAULT '[]', stock INTEGER NOT NULL DEFAULT 0, made_to_order INTEGER NOT NULL DEFAULT 0,
    tag TEXT NOT NULL DEFAULT 'New arrival', active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY, order_number TEXT NOT NULL UNIQUE, customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL, customer_phone TEXT NOT NULL, address TEXT NOT NULL,
    state TEXT NOT NULL, city TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '',
    items TEXT NOT NULL, amount_kobo INTEGER NOT NULL, shipping_kobo INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', payment_reference TEXT UNIQUE,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, paid_at TEXT
  );
  CREATE TABLE IF NOT EXISTS subscribers (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, consent_at TEXT NOT NULL,
    unsubscribe_hash TEXT NOT NULL UNIQUE, active INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS contact_messages (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL,
    message TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS admin_sessions (
    token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY, value TEXT NOT NULL
  );
`)

const initialProducts = [
  ['adire-midi', 'The Adire Midi Dress', 'Dresses', 68500, 'A modern heirloom in hand-dyed adire. Cut with a sculpted waist, softly gathered sleeves and an effortless midi hem.', 'photo-1539008835657-9e8e9680c956', ['XS', 'S', 'M', 'L', 'XL'], ['Indigo', 'Ivory'], 12, 0, 'Bestseller'],
  ['lagos-set', 'Lagos Linen Co-ord', 'Two-Piece Sets', 82500, 'Easy elegance, from the first meeting to the last light. A relaxed linen shirt and tailored wide-leg trouser, made for moving.', 'photo-1594633312681-425c7b97ccd1', ['XS', 'S', 'M', 'L', 'XL'], ['Oat', 'Black'], 8, 0, 'New arrival'],
  ['amara-skirt', 'Amara Pleated Skirt', 'Skirts', 49500, 'Fluid pleats and a considered silhouette bring a little occasion to the everyday. Designed to be worn your way.', 'photo-1583496661160-fb5886a0aaaa', ['XS', 'S', 'M', 'L'], ['Burgundy', 'Sand'], 0, 1, 'Made to order'],
  ['studio-trouser', 'Studio Wide-Leg Trouser', 'Trousers', 56500, 'Thoughtful tailoring with a high rise, clean front and generous drape. The piece you will reach for again and again.', 'photo-1509631179647-0177331693ae', ['XS', 'S', 'M', 'L', 'XL'], ['Espresso', 'Cream'], 15, 0, 'New arrival'],
  ['aso-ebi-gown', 'The Aso-Ebi Gown', 'Dresses', 145000, 'A statement in sculptural elegance. Crafted in limited runs for the celebrations that stay with you.', 'photo-1566174053879-31528523f8ae', ['S', 'M', 'L', 'XL'], ['Wine', 'Emerald'], 0, 1, 'Made to order'],
  ['weekend-set', 'Sunday Ease Set', 'Two-Piece Sets', 74500, 'A soft, considered set for slow mornings and wherever the afternoon takes you. Sold together, styled forever.', 'photo-1483985988355-763728e1935b', ['XS', 'S', 'M', 'L', 'XL'], ['Butter', 'Terracotta'], 10, 0, 'Bestseller'],
  ['silk-wrap', 'Sola Silk Wrap Top', 'Ready-to-Wear', 42000, 'A graceful wrap silhouette in a luminous, fluid finish. Beautiful on its own; even better with the matching skirt.', 'photo-1551163943-3f6a855d1153', ['XS', 'S', 'M', 'L'], ['Champagne', 'Black'], 6, 0, 'Limited edition'],
  ['occasion-skirt', 'Ọ̀ṣun Occasion Skirt', 'Made-to-Order', 98000, 'An expressive, full-length silhouette made individually for you. Allow two to three weeks for its creation.', 'photo-1490481651871-ab68de25d43d', ['S', 'M', 'L', 'XL'], ['Gold', 'Burgundy'], 0, 1, 'Made to order'],
]

const productCount = db.prepare('SELECT COUNT(*) AS count FROM products').get().count
if (!productCount) {
  const insert = db.prepare('INSERT INTO products (id, name, category, price, description, images, sizes, colors, stock, made_to_order, tag) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  const seed = db.transaction(() => initialProducts.forEach(([id, name, category, price, description, image, sizes, colors, stock, madeToOrder, tag], index) => {
    const alternateImage = initialProducts[(index + 1) % initialProducts.length][5]
    const images = [image, alternateImage].map((source) => `https://images.unsplash.com/${source}?auto=format&fit=crop&w=1000&q=85`)
    insert.run(id, name, category, price, description, JSON.stringify(images), JSON.stringify(sizes), JSON.stringify(colors), stock, madeToOrder, tag)
  }))
  seed()
}

for (const [key, value] of Object.entries({ lagos_fee: '350000', national_fee: '500000', free_shipping_threshold: '15000000', delivery_policy: 'Lagos: 1–3 business days. Other Nigerian states: 3–7 business days. Made-to-order production: 2–3 weeks.' })) {
  db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').run(key, value)
}

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1)
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: process.env.NODE_ENV === 'production' ? {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", 'https://images.unsplash.com', 'data:'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
    },
  } : false,
}))
app.use(express.json({ limit: '30kb' }))
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 8 },
  fileFilter: (_req, file, callback) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) callback(null, true)
    else callback(new Error('Upload JPEG, PNG, or WebP images only.'))
  },
})
app.use('/api/admin/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false }))
app.use('/api/checkout', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false }))
app.use('/api/newsletter', rateLimit({ windowMs: 60 * 60 * 1000, limit: 6, standardHeaders: true, legacyHeaders: false }))
app.use('/api/contact', rateLimit({ windowMs: 60 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false }))

const publicProduct = (row) => {
  if (!row) return row
  const images = JSON.parse(row.images)
  const firstImage = images[0] || ''
  return {
    id: row.id, name: row.name, category: row.category, price: row.price,
    description: row.description, images,
    image: firstImage.startsWith('https://images.unsplash.com/') ? firstImage.replace(/^https:\/\/images\.unsplash\.com\//, '').split('?')[0] : firstImage,
    sizes: JSON.parse(row.sizes), colors: JSON.parse(row.colors), stock: row.stock,
    madeToOrder: Boolean(row.made_to_order), tag: row.tag,
  }
}
const isEmail = (email) => typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
const safeString = (value, max = 500) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex')
const setting = (key) => db.prepare('SELECT value FROM settings WHERE key = ?').get(key)?.value
const paystackSecret = () => process.env.PAYSTACK_SECRET_KEY
const normalizeStatus = (row) => row ? { ...row, items: JSON.parse(row.items) } : row

let mailer
if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
  mailer = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  })
}

async function sendOrderEmail(order) {
  if (!mailer || !process.env.MAIL_FROM) return
  await mailer.sendMail({
    from: process.env.MAIL_FROM,
    to: order.customer_email,
    subject: `Your BÙGÀ order ${order.order_number} is confirmed`,
    text: `Thank you, ${order.customer_name}. We have received your payment for order ${order.order_number}. We will send updates as your pieces make their way to you.\n\nTotal paid: ₦${(order.amount_kobo / 100).toLocaleString('en-NG')}\nDelivery: ${order.address}, ${order.city}, ${order.state}\n\nBÙGÀ — Wear Your Confidence.`,
  })
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }))
app.get('/api/products', (_req, res) => {
  const rows = db.prepare('SELECT * FROM products WHERE active = 1 ORDER BY created_at DESC').all()
  res.json(rows.map(publicProduct))
})
app.get('/api/shipping', (_req, res) => res.json({
  lagosFee: Number(setting('lagos_fee')) / 100,
  nationalFee: Number(setting('national_fee')) / 100,
  freeShippingThreshold: Number(setting('free_shipping_threshold')) / 100,
  deliveryPolicy: setting('delivery_policy'),
}))

app.post('/api/newsletter', (req, res) => {
  const { email, consent } = req.body || {}
  if (!isEmail(email) || consent !== true) return res.status(400).json({ error: 'Enter a valid email address and consent to receive emails.' })
  const token = crypto.randomBytes(32).toString('hex')
  try {
    db.prepare('INSERT INTO subscribers (id, email, consent_at, unsubscribe_hash) VALUES (?, ?, ?, ?)').run(crypto.randomUUID(), email.trim().toLowerCase(), new Date().toISOString(), hash(token))
  } catch (error) {
    if (error.code !== 'SQLITE_CONSTRAINT_UNIQUE') throw error
    const existing = db.prepare('SELECT id FROM subscribers WHERE email = ?').get(email.trim().toLowerCase())
    db.prepare('UPDATE subscribers SET active = 1, consent_at = ?, unsubscribe_hash = ? WHERE id = ?').run(new Date().toISOString(), hash(token), existing.id)
  }
  if (mailer && process.env.MAIL_FROM) {
    const link = `${process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 3000}`}/api/newsletter/unsubscribe/${token}`
    mailer.sendMail({ from: process.env.MAIL_FROM, to: email.trim(), subject: 'You are on the BÙGÀ list', text: `Thank you for joining us. We will only write when we have something worth sharing.\n\nUnsubscribe: ${link}` }).catch((error) => console.error('Newsletter welcome email failed:', error.message))
  }
  res.status(201).json({ message: 'Subscription saved.' })
})

app.get('/api/newsletter/unsubscribe/:token', (req, res) => {
  const tokenHash = hash(req.params.token || '')
  const result = db.prepare('UPDATE subscribers SET active = 0 WHERE unsubscribe_hash = ? AND active = 1').run(tokenHash)
  res.status(result.changes ? 200 : 404).type('html').send(result.changes
    ? '<!doctype html><meta name="viewport" content="width=device-width"><title>BÙGÀ</title><body style="font:16px sans-serif;text-align:center;padding:15vh 20px"><h1>BÙGÀ</h1><p>You have been unsubscribed. We will miss you, but we respect your inbox.</p></body>'
    : '<!doctype html><meta name="viewport" content="width=device-width"><title>BÙGÀ</title><body style="font:16px sans-serif;text-align:center;padding:15vh 20px"><h1>BÙGÀ</h1><p>This unsubscribe link is invalid or has already been used.</p></body>')
})

app.post('/api/contact', (req, res) => {
  const { name, email, message } = req.body || {}
  if (!safeString(name, 120) || !isEmail(email) || !safeString(message, 2000)) return res.status(400).json({ error: 'Please enter your name, a valid email, and a message.' })
  db.prepare('INSERT INTO contact_messages (id, name, email, message) VALUES (?, ?, ?, ?)').run(crypto.randomUUID(), name.trim(), email.trim().toLowerCase(), message.trim())
  if (mailer && process.env.MAIL_FROM && process.env.CONTACT_EMAIL) {
    mailer.sendMail({ from: process.env.MAIL_FROM, to: process.env.CONTACT_EMAIL, replyTo: email.trim(), subject: `BÙGÀ website enquiry from ${name.trim()}`, text: `${message.trim()}\n\nReply to: ${email.trim()}` }).catch((error) => console.error('Contact notification failed:', error.message))
  }
  res.status(201).json({ message: 'Message received.' })
})

app.post('/api/checkout', async (req, res) => {
  if (!paystackSecret()) return res.status(503).json({ error: 'Secure checkout is not configured yet. Please contact BÙGÀ on WhatsApp to place your order.' })
  const { customer, items } = req.body || {}
  const fieldsOk = customer && safeString(customer.name, 120) && isEmail(customer.email)
    && safeString(customer.phone, 24) && safeString(customer.address, 400)
    && safeString(customer.state, 80) && safeString(customer.city, 80)
    && (customer.notes === undefined || typeof customer.notes === 'string' && customer.notes.length <= 500)
  if (!fieldsOk || !Array.isArray(items) || !items.length || items.length > 40) return res.status(400).json({ error: 'Please review your delivery details and shopping bag.' })

  const orderItems = []
  const requestedStock = new Map()
  for (const entry of items) {
    if (!entry || typeof entry.id !== 'string' || !Number.isInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > 10 || !safeString(entry.size, 12) || !safeString(entry.color, 50)) {
      return res.status(400).json({ error: 'One or more items have invalid options or quantities.' })
    }
    const product = db.prepare('SELECT * FROM products WHERE id = ? AND active = 1').get(entry.id)
    if (!product || !JSON.parse(product.sizes).includes(entry.size) || !JSON.parse(product.colors).includes(entry.color)) return res.status(400).json({ error: 'A selected product option is no longer available. Please refresh your bag.' })
    const requested = (requestedStock.get(product.id) || 0) + entry.quantity
    requestedStock.set(product.id, requested)
    if (!product.made_to_order && product.stock < requested) return res.status(409).json({ error: `${product.name} is no longer available in that quantity.` })
    orderItems.push({ id: product.id, name: product.name, price: product.price, image: JSON.parse(product.images)[0], size: entry.size, color: entry.color, quantity: entry.quantity, madeToOrder: Boolean(product.made_to_order) })
  }

  const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const isLagos = customer.state.trim().toLowerCase() === 'lagos'
  const shipping = subtotal >= Number(setting('free_shipping_threshold')) ? 0 : Number(setting(isLagos ? 'lagos_fee' : 'national_fee'))
  const totalKobo = subtotal * 100 + shipping
  const id = crypto.randomUUID()
  const orderNumber = `BUGA-${new Date().toISOString().slice(2, 10).replaceAll('-', '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`
  const reference = `buga_${crypto.randomUUID().replaceAll('-', '')}`
  const order = {
    id, order_number: orderNumber, customer_name: customer.name.trim(),
    customer_email: customer.email.trim().toLowerCase(), customer_phone: customer.phone.trim(),
    address: customer.address.trim(), state: customer.state.trim(), city: customer.city.trim(),
    notes: (customer.notes || '').trim(), items: orderItems,
    amount_kobo: totalKobo, shipping_kobo: shipping, status: 'pending', payment_reference: reference,
  }
  db.prepare(`INSERT INTO orders (id, order_number, customer_name, customer_email, customer_phone, address, state, city, notes, items, amount_kobo, shipping_kobo, payment_reference)
    VALUES (@id, @order_number, @customer_name, @customer_email, @customer_phone, @address, @state, @city, @notes, @items, @amount_kobo, @shipping_kobo, @payment_reference)`)
    .run({ ...order, items: JSON.stringify(orderItems) })

  try {
    const response = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: { Authorization: `Bearer ${paystackSecret()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: order.customer_email, amount: totalKobo, currency: 'NGN', reference, callback_url: `${process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`}/?payment=verify`, metadata: { order_number: orderNumber } }),
      signal: AbortSignal.timeout(15000),
    })
    const result = await response.json()
    if (!response.ok || !result.status || !result.data?.authorization_url) throw new Error(result.message || 'Payment provider unavailable.')
    res.status(201).json({ authorization_url: result.data.authorization_url, reference, order_number: orderNumber })
  } catch (error) {
    db.prepare("UPDATE orders SET status = 'payment_failed' WHERE id = ? AND status = 'pending'").run(id)
    console.error('Paystack initialization failed:', error.message)
    res.status(502).json({ error: 'We could not connect to secure payment. Your order has not been charged. Please try again or contact us.' })
  }
})

app.get('/api/payments/verify', async (req, res) => {
  const reference = req.query.reference
  if (typeof reference !== 'string' || !/^buga_[0-9a-f]{32}$/.test(reference) || !paystackSecret()) return res.status(400).json({ error: 'Payment reference is invalid or payment verification is not configured.' })
  const order = db.prepare('SELECT * FROM orders WHERE payment_reference = ?').get(reference)
  if (!order) return res.status(404).json({ error: 'We could not find this order.' })
  if (['paid', 'processing', 'shipped', 'delivered'].includes(order.status)) return res.json({ status: 'success', order_number: order.order_number, customer_name: order.customer_name })
  try {
    const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${paystackSecret()}` }, signal: AbortSignal.timeout(15000) })
    const result = await response.json()
    if (!response.ok || !result.status) throw new Error('Payment could not be verified right now.')
    const transaction = result.data
    if (transaction.status !== 'success' || transaction.amount !== order.amount_kobo || transaction.currency !== 'NGN' || transaction.reference !== order.payment_reference) {
      db.prepare("UPDATE orders SET status = 'payment_failed' WHERE id = ? AND status = 'pending'").run(order.id)
      return res.status(402).json({ status: 'failed', error: 'Payment was not completed. Your order has not been confirmed.' })
    }

    const finalize = db.transaction(() => {
      const current = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id)
      if (['paid', 'processing', 'shipped', 'delivered'].includes(current.status)) return current
      for (const item of JSON.parse(current.items)) {
        if (item.madeToOrder) continue
        const updated = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?').run(item.quantity, item.id, item.quantity)
        if (!updated.changes) throw new Error(`Insufficient stock for ${item.name}.`)
      }
      db.prepare("UPDATE orders SET status = 'paid', paid_at = ? WHERE id = ?").run(new Date().toISOString(), current.id)
      return db.prepare('SELECT * FROM orders WHERE id = ?').get(current.id)
    })
    const paidOrder = normalizeStatus(finalize())
    await sendOrderEmail(paidOrder).catch((error) => console.error('Order confirmation email failed:', error.message))
    res.json({ status: 'success', order_number: paidOrder.order_number, customer_name: paidOrder.customer_name })
  } catch (error) {
    if (error.message.startsWith('Insufficient stock')) {
      db.prepare("UPDATE orders SET status = 'payment_review' WHERE id = ?").run(order.id)
      return res.status(409).json({ status: 'review', error: 'Payment was received, but the order needs our attention. Please contact BÙGÀ with your order number.' })
    }
    console.error('Paystack verification failed:', error.message)
    res.status(502).json({ error: 'Payment verification is temporarily unavailable. Please refresh this page or contact BÙGÀ.' })
  }
})

app.post('/api/admin/login', (req, res) => {
  const { email, password } = req.body || {}
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) return res.status(503).json({ error: 'Admin access has not been configured by the store owner.' })
  const givenPassword = typeof password === 'string' ? password : ''
  const expected = crypto.scryptSync(process.env.ADMIN_PASSWORD, process.env.ADMIN_EMAIL.toLowerCase(), 64)
  const provided = crypto.scryptSync(givenPassword, process.env.ADMIN_EMAIL.toLowerCase(), 64)
  if (typeof email !== 'string' || email.trim().toLowerCase() !== process.env.ADMIN_EMAIL.trim().toLowerCase() || !crypto.timingSafeEqual(expected, provided)) {
    return res.status(401).json({ error: 'Email or password is incorrect.' })
  }
  const token = crypto.randomBytes(32).toString('hex')
  db.prepare('INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)').run(hash(token), Date.now() + 8 * 60 * 60 * 1000)
  res.setHeader('Set-Cookie', `buga_admin=${token}; HttpOnly; Path=/api/admin; SameSite=Strict; Max-Age=28800${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`)
  res.json({ authenticated: true })
})

function requireAdmin(req, res, next) {
  const token = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith('buga_admin='))?.slice('buga_admin='.length)
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return res.status(401).json({ error: 'Please sign in again.' })
  const session = db.prepare('SELECT token_hash FROM admin_sessions WHERE token_hash = ? AND expires_at > ?').get(hash(token), Date.now())
  if (!session) return res.status(401).json({ error: 'Your admin session has expired. Please sign in again.' })
  next()
}

app.use('/api/admin', requireAdmin)
app.get('/api/admin/products', (_req, res) => {
  res.json(db.prepare('SELECT * FROM products ORDER BY created_at DESC').all().map((row) => ({ ...publicProduct(row), active: Boolean(row.active) })))
})
app.post('/api/admin/uploads', imageUpload.array('images', 8), async (req, res) => {
  const files = req.files || []
  if (!files.length) return res.status(400).json({ error: 'Choose at least one product image to upload.' })
  const detectedTypes = await Promise.all(files.map((file) => fileTypeFromBuffer(file.buffer)))
  const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
  if (detectedTypes.some((type) => !type || !allowedTypes.has(type.mime))) return res.status(400).json({ error: 'One or more files are not valid JPEG, PNG, or WebP images.' })
  const saved = []
  try {
    for (let index = 0; index < files.length; index += 1) {
      const filename = `${crypto.randomUUID()}.${detectedTypes[index].ext}`
      await fs.promises.writeFile(path.join(uploadDirectory, filename), files[index].buffer, { flag: 'wx', mode: 0o644 })
      saved.push(`/uploads/${filename}`)
    }
  } catch (error) {
    await Promise.all(saved.map((image) => fs.promises.unlink(path.join(uploadDirectory, image.slice('/uploads/'.length))).catch((cleanupError) => console.error('Uploaded image cleanup failed:', cleanupError.message))))
    throw error
  }
  res.status(201).json({ images: saved })
})
app.post('/api/admin/products', (req, res) => {
  const { name, category, price, description, images, sizes, colors, stock, madeToOrder, tag } = req.body || {}
  if (!safeString(name, 120) || !safeString(category, 60) || !Number.isSafeInteger(price) || price < 1 || !safeString(description, 3000) || !Array.isArray(sizes) || !sizes.length || sizes.length > 20 || sizes.some((item) => !safeString(item, 20)) || !Array.isArray(colors) || !colors.length || colors.length > 20 || colors.some((item) => !safeString(item, 50)) || !Number.isInteger(stock) || stock < 0 || !Array.isArray(images) || !images.length || images.length > 8 || images.some((item) => typeof item !== 'string' || item.length > 1000) || typeof madeToOrder !== 'boolean') {
    return res.status(400).json({ error: 'Product details are invalid. Please check the name, price, stock, images, sizes, and colours.' })
  }
  const id = crypto.randomUUID()
  db.prepare('INSERT INTO products (id, name, category, price, description, images, sizes, colors, stock, made_to_order, tag) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, name.trim(), category.trim(), price, description.trim(), JSON.stringify(images), JSON.stringify(sizes), JSON.stringify(colors), stock, Number(madeToOrder), safeString(tag, 50) ? tag.trim() : 'New arrival')
  res.status(201).json(publicProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(id)))
})

app.put('/api/admin/products/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id)
  if (!existing) return res.status(404).json({ error: 'Product not found.' })
  const body = req.body || {}
  const values = {
    name: body.name ?? existing.name, category: body.category ?? existing.category,
    price: body.price ?? existing.price, description: body.description ?? existing.description,
    images: body.images ?? JSON.parse(existing.images), sizes: body.sizes ?? JSON.parse(existing.sizes),
    colors: body.colors ?? JSON.parse(existing.colors), stock: body.stock ?? existing.stock,
    madeToOrder: body.madeToOrder ?? Boolean(existing.made_to_order), tag: body.tag ?? existing.tag,
  }
  if (!safeString(values.name, 120) || !safeString(values.category, 60) || !Number.isSafeInteger(values.price) || values.price < 1 || !safeString(values.description, 3000) || !Array.isArray(values.sizes) || !values.sizes.length || values.sizes.length > 20 || values.sizes.some((item) => !safeString(item, 20)) || !Array.isArray(values.colors) || !values.colors.length || values.colors.length > 20 || values.colors.some((item) => !safeString(item, 50)) || !Number.isInteger(values.stock) || values.stock < 0 || !Array.isArray(values.images) || !values.images.length || values.images.length > 8 || values.images.some((item) => typeof item !== 'string' || item.length > 1000) || typeof values.madeToOrder !== 'boolean' || !safeString(values.tag, 50)) return res.status(400).json({ error: 'Product details are invalid.' })
  db.prepare('UPDATE products SET name = ?, category = ?, price = ?, description = ?, images = ?, sizes = ?, colors = ?, stock = ?, made_to_order = ?, tag = ? WHERE id = ?')
    .run(values.name.trim(), values.category.trim(), values.price, values.description.trim(), JSON.stringify(values.images), JSON.stringify(values.sizes), JSON.stringify(values.colors), values.stock, Number(values.madeToOrder), values.tag.trim(), req.params.id)
  res.json(publicProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id)))
})

app.delete('/api/admin/products/:id', (req, res) => {
  const result = db.prepare('UPDATE products SET active = 0 WHERE id = ?').run(req.params.id)
  if (!result.changes) return res.status(404).json({ error: 'Product not found.' })
  res.status(204).end()
})

app.get('/api/admin/orders', (_req, res) => res.json(db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 200').all().map(normalizeStatus)))
app.patch('/api/admin/orders/:id', (req, res) => {
  const allowed = ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'payment_failed', 'payment_review']
  if (!allowed.includes(req.body?.status)) return res.status(400).json({ error: 'This order status is not valid.' })
  const result = db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(req.body.status, req.params.id)
  if (!result.changes) return res.status(404).json({ error: 'Order not found.' })
  res.json(normalizeStatus(db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id)))
})

app.get('/api/admin/stats', (_req, res) => res.json({
  paidOrders: db.prepare("SELECT COUNT(*) AS count FROM orders WHERE status IN ('paid', 'processing', 'shipped', 'delivered')").get().count,
  revenueKobo: db.prepare("SELECT COALESCE(SUM(amount_kobo), 0) AS total FROM orders WHERE status IN ('paid', 'processing', 'shipped', 'delivered')").get().total,
  activeProducts: db.prepare('SELECT COUNT(*) AS count FROM products WHERE active = 1').get().count,
  lowStock: db.prepare('SELECT COUNT(*) AS count FROM products WHERE active = 1 AND made_to_order = 0 AND stock <= 3').get().count,
  subscribers: db.prepare('SELECT COUNT(*) AS count FROM subscribers WHERE active = 1').get().count,
}))

app.get('/api/admin/settings', (_req, res) => res.json({
  lagosFee: Number(setting('lagos_fee')) / 100,
  nationalFee: Number(setting('national_fee')) / 100,
  freeShippingThreshold: Number(setting('free_shipping_threshold')) / 100,
  deliveryPolicy: setting('delivery_policy'),
}))
app.put('/api/admin/settings', (req, res) => {
  const { lagosFee, nationalFee, freeShippingThreshold, deliveryPolicy } = req.body || {}
  if (![lagosFee, nationalFee, freeShippingThreshold].every((value) => Number.isSafeInteger(value) && value >= 0 && value <= 10000000) || !safeString(deliveryPolicy, 1200)) return res.status(400).json({ error: 'Shipping settings are invalid.' })
  const update = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
  const save = db.transaction(() => {
    update.run('lagos_fee', String(lagosFee * 100))
    update.run('national_fee', String(nationalFee * 100))
    update.run('free_shipping_threshold', String(freeShippingThreshold * 100))
    update.run('delivery_policy', deliveryPolicy.trim())
  })
  save()
  res.json({ lagosFee, nationalFee, freeShippingThreshold, deliveryPolicy: deliveryPolicy.trim() })
})

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  const token = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith('buga_admin='))?.slice('buga_admin='.length)
  if (token) db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(hash(token))
  res.setHeader('Set-Cookie', `buga_admin=; HttpOnly; Path=/api/admin; SameSite=Strict; Max-Age=0${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`)
  res.status(204).end()
})

app.use('/uploads', express.static(uploadDirectory, { maxAge: '1d' }))
if (fs.existsSync(path.join(root, 'dist'))) {
  app.use(express.static(path.join(root, 'public'), { maxAge: '1d' }))
  app.use(express.static(path.join(root, 'dist'), { maxAge: '1h' }))
  app.get(/.*/, (_req, res) => res.sendFile(path.join(root, 'dist', 'index.html')))
}

app.use((error, _req, res, _next) => {
  void _next
  if (error instanceof multer.MulterError) return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: 'Images must be at most 5 MB each, with up to 8 images per upload.' })
  if (error.message === 'Upload JPEG, PNG, or WebP images only.') return res.status(400).json({ error: error.message })
  if (error instanceof SyntaxError && 'body' in error) return res.status(400).json({ error: 'Request body must be valid JSON.' })
  console.error('Unhandled API error:', error.message)
  res.status(500).json({ error: 'Something went wrong. Please try again.' })
})

const port = Number(process.env.PORT || 3000)
app.listen(port, () => console.log(`BÙGÀ API listening on http://localhost:${port}`))
