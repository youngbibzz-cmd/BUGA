import 'dotenv/config'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { MongoClient } from 'mongodb'
import express from 'express'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import nodemailer from 'nodemailer'
import multer from 'multer'
import { fileTypeFromBuffer } from 'file-type'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const uploadDirectory = path.resolve(root, process.env.UPLOADS_DIR || 'public/uploads')
fs.mkdirSync(uploadDirectory, { recursive: true })

const mongoUri = process.env.MONGO_URI?.trim()
if (!mongoUri) {
  console.error('Missing MONGO_URI. Add the MongoDB Atlas connection string to .env.')
  process.exit(1)
}

const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 10000 })
const database = client.db(process.env.MONGODB_DB || 'buga')
const products = database.collection('products')
const orders = database.collection('orders')
const subscribers = database.collection('subscribers')
const contacts = database.collection('contact_messages')
const adminSessions = database.collection('admin_sessions')
const customers = database.collection('customers')
const customerSessions = database.collection('customer_sessions')
const settings = database.collection('settings')

const initialProducts = [
  ['adire-midi', 'The Adire Midi Dress', 'Dresses', 68500, 'A modern heirloom in hand-dyed adire. Cut with a sculpted waist, softly gathered sleeves and an effortless midi hem.', 'photo-1539008835657-9e8e9680c956', ['XS', 'S', 'M', 'L', 'XL'], ['Indigo', 'Ivory'], 12, false, 'Bestseller'],
  ['lagos-set', 'Lagos Linen Co-ord', 'Two-Piece Sets', 82500, 'Easy elegance, from the first meeting to the last light. A relaxed linen shirt and tailored wide-leg trouser, made for moving.', 'photo-1594633312681-425c7b97ccd1', ['XS', 'S', 'M', 'L', 'XL'], ['Oat', 'Black'], 8, false, 'New arrival'],
  ['amara-skirt', 'Amara Pleated Skirt', 'Skirts', 49500, 'Fluid pleats and a considered silhouette bring a little occasion to the everyday. Designed to be worn your way.', 'photo-1583496661160-fb5886a0aaaa', ['XS', 'S', 'M', 'L'], ['Burgundy', 'Sand'], 0, true, 'Made to order'],
  ['studio-trouser', 'Studio Wide-Leg Trouser', 'Trousers', 56500, 'Thoughtful tailoring with a high rise, clean front and generous drape. The piece you will reach for again and again.', 'photo-1509631179647-0177331693ae', ['XS', 'S', 'M', 'L', 'XL'], ['Espresso', 'Cream'], 15, false, 'New arrival'],
  ['aso-ebi-gown', 'The Aso-Ebi Gown', 'Dresses', 145000, 'A statement in sculptural elegance. Crafted in limited runs for the celebrations that stay with you.', 'photo-1566174053879-31528523f8ae', ['S', 'M', 'L', 'XL'], ['Wine', 'Emerald'], 0, true, 'Made to order'],
  ['weekend-set', 'Sunday Ease Set', 'Two-Piece Sets', 74500, 'A soft, considered set for slow mornings and wherever the afternoon takes you. Sold together, styled forever.', 'photo-1483985988355-763728e1935b', ['XS', 'S', 'M', 'L', 'XL'], ['Butter', 'Terracotta'], 10, false, 'Bestseller'],
  ['silk-wrap', 'Sola Silk Wrap Top', 'Ready-to-Wear', 42000, 'A graceful wrap silhouette in a luminous, fluid finish. Beautiful on its own; even better with the matching skirt.', 'photo-1551163943-3f6a855d1153', ['XS', 'S', 'M', 'L'], ['Champagne', 'Black'], 6, false, 'Limited edition'],
  ['occasion-skirt', 'Ọ̀ṣun Occasion Skirt', 'Made-to-Order', 98000, 'An expressive, full-length silhouette made individually for you. Allow two to three weeks for its creation.', 'photo-1490481651871-ab68de25d43d', ['S', 'M', 'L', 'XL'], ['Gold', 'Burgundy'], 0, true, 'Made to order'],
]
const defaultSettings = {
  lagos_fee: '350000',
  national_fee: '500000',
  free_shipping_threshold: '15000000',
  delivery_policy: 'Lagos: 1–3 business days. Other Nigerian states: 3–7 business days. Made-to-order production: 2–3 weeks.',
}
const now = () => new Date().toISOString()
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex')
const isEmail = (email) => typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
const safeString = (value, max = 500) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max
const paystackSecret = () => process.env.PAYSTACK_SECRET_KEY
const setting = async (key) => (await settings.findOne({ key }))?.value
const paidStatuses = ['paid', 'processing', 'shipped', 'delivered']

async function initializeDatabase() {
  await Promise.all([
    products.createIndex({ id: 1 }, { unique: true }),
    orders.createIndex({ id: 1 }, { unique: true }),
    orders.createIndex({ order_number: 1 }, { unique: true }),
    orders.createIndex({ payment_reference: 1 }, { unique: true, sparse: true }),
    subscribers.createIndex({ email: 1 }, { unique: true }),
    subscribers.createIndex({ unsubscribe_hash: 1 }, { unique: true }),
    adminSessions.createIndex({ token_hash: 1 }, { unique: true }),
    adminSessions.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    customers.createIndex({ id: 1 }, { unique: true }),
    customers.createIndex({ email: 1 }, { unique: true }),
    customerSessions.createIndex({ token_hash: 1 }, { unique: true }),
    customerSessions.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    settings.createIndex({ key: 1 }, { unique: true }),
  ])

  if (await products.estimatedDocumentCount() === 0) {
    const seed = initialProducts.map(([id, name, category, price, description, image, sizes, colors, stock, madeToOrder, tag], index) => {
      const alternateImage = initialProducts[(index + 1) % initialProducts.length][5]
      return {
        id, name, category, price, description,
        images: [image, alternateImage].map((source) => `https://images.unsplash.com/${source}?auto=format&fit=crop&w=1000&q=85`),
        sizes, colors, stock, made_to_order: madeToOrder, tag, active: true, created_at: now(),
      }
    })
    await products.insertMany(seed, { ordered: true })
  }

  await settings.bulkWrite(Object.entries(defaultSettings).map(([key, value]) => ({
    updateOne: { filter: { key }, update: { $setOnInsert: { key, value } }, upsert: true },
  })))
}

const publicProduct = (row) => {
  if (!row) return row
  const images = Array.isArray(row.images) ? row.images : []
  const firstImage = images[0] || ''
  return {
    id: row.id, name: row.name, category: row.category, price: row.price,
    description: row.description, images,
    image: firstImage.startsWith('https://images.unsplash.com/') ? firstImage.replace(/^https:\/\/images\.unsplash\.com\//, '').split('?')[0] : firstImage,
    sizes: row.sizes || [], colors: row.colors || [], stock: row.stock,
    madeToOrder: Boolean(row.made_to_order), tag: row.tag,
  }
}
const publicOrder = (row) => {
  if (!row) return row
  const order = { ...row }
  delete order._id
  return order
}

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
app.use('/api/auth/register', rateLimit({ windowMs: 60 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false }))
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false }))
app.use('/api/admin/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false }))
app.use('/api/checkout', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false }))
app.use('/api/newsletter', rateLimit({ windowMs: 60 * 60 * 1000, limit: 6, standardHeaders: true, legacyHeaders: false }))
app.use('/api/contact', rateLimit({ windowMs: 60 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false }))

app.get('/api/health', async (_req, res) => {
  await database.command({ ping: 1 })
  res.json({ status: 'ok', database: 'connected' })
})
app.get('/api/products', async (_req, res) => {
  const rows = await products.find({ active: true }).sort({ created_at: -1 }).toArray()
  res.json(rows.map(publicProduct))
})
app.get('/api/shipping', async (_req, res) => res.json({
  lagosFee: Number(await setting('lagos_fee')) / 100,
  nationalFee: Number(await setting('national_fee')) / 100,
  freeShippingThreshold: Number(await setting('free_shipping_threshold')) / 100,
  deliveryPolicy: await setting('delivery_policy'),
}))

app.post('/api/newsletter', async (req, res) => {
  const { email, consent } = req.body || {}
  if (!isEmail(email) || consent !== true) return res.status(400).json({ error: 'Enter a valid email address and consent to receive emails.' })
  const normalizedEmail = email.trim().toLowerCase()
  const token = crypto.randomBytes(32).toString('hex')
  await subscribers.updateOne(
    { email: normalizedEmail },
    { $set: { consent_at: now(), unsubscribe_hash: hash(token), active: true }, $setOnInsert: { id: crypto.randomUUID(), email: normalizedEmail } },
    { upsert: true },
  )
  if (mailer && process.env.MAIL_FROM) {
    const link = `${process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 3000}`}/api/newsletter/unsubscribe/${token}`
    mailer.sendMail({ from: process.env.MAIL_FROM, to: normalizedEmail, subject: 'You are on the BÙGÀ list', text: `Thank you for joining us. We will only write when we have something worth sharing.\n\nUnsubscribe: ${link}` }).catch((error) => console.error('Newsletter welcome email failed:', error.message))
  }
  res.status(201).json({ message: 'Subscription saved.' })
})

app.get('/api/newsletter/unsubscribe/:token', async (req, res) => {
  const result = await subscribers.updateOne({ unsubscribe_hash: hash(req.params.token || ''), active: true }, { $set: { active: false } })
  res.status(result.modifiedCount ? 200 : 404).type('html').send(result.modifiedCount
    ? '<!doctype html><meta name="viewport" content="width=device-width"><title>BÙGÀ</title><body style="font:16px sans-serif;text-align:center;padding:15vh 20px"><h1>BÙGÀ</h1><p>You have been unsubscribed. We will miss you, but we respect your inbox.</p></body>'
    : '<!doctype html><meta name="viewport" content="width=device-width"><title>BÙGÀ</title><body style="font:16px sans-serif;text-align:center;padding:15vh 20px"><h1>BÙGÀ</h1><p>This unsubscribe link is invalid or has already been used.</p></body>')
})

app.post('/api/contact', async (req, res) => {
  const { name, email, message } = req.body || {}
  if (!safeString(name, 120) || !isEmail(email) || !safeString(message, 2000)) return res.status(400).json({ error: 'Please enter your name, a valid email, and a message.' })
  const cleanName = name.trim()
  const cleanEmail = email.trim().toLowerCase()
  const cleanMessage = message.trim()
  await contacts.insertOne({ id: crypto.randomUUID(), name: cleanName, email: cleanEmail, message: cleanMessage, created_at: now() })
  if (mailer && process.env.MAIL_FROM && process.env.CONTACT_EMAIL) {
    mailer.sendMail({ from: process.env.MAIL_FROM, to: process.env.CONTACT_EMAIL, replyTo: cleanEmail, subject: `BÙGÀ website enquiry from ${cleanName}`, text: `${cleanMessage}\n\nReply to: ${cleanEmail}` }).catch((error) => console.error('Contact notification failed:', error.message))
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
    const product = await products.findOne({ id: entry.id, active: true })
    if (!product || !product.sizes.includes(entry.size) || !product.colors.includes(entry.color)) return res.status(400).json({ error: 'A selected product option is no longer available. Please refresh your bag.' })
    const requested = (requestedStock.get(product.id) || 0) + entry.quantity
    requestedStock.set(product.id, requested)
    if (!product.made_to_order && product.stock < requested) return res.status(409).json({ error: `${product.name} is no longer available in that quantity.` })
    orderItems.push({ id: product.id, name: product.name, price: product.price, image: product.images[0], size: entry.size, color: entry.color, quantity: entry.quantity, madeToOrder: Boolean(product.made_to_order) })
  }

  const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const isLagos = customer.state.trim().toLowerCase() === 'lagos'
  const shipping = subtotal >= Number(await setting('free_shipping_threshold')) ? 0 : Number(await setting(isLagos ? 'lagos_fee' : 'national_fee'))
  const totalKobo = subtotal * 100 + shipping
  const id = crypto.randomUUID()
  const orderNumber = `BUGA-${new Date().toISOString().slice(2, 10).replaceAll('-', '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`
  const reference = `buga_${crypto.randomUUID().replaceAll('-', '')}`
  const order = {
    id, order_number: orderNumber, customer_name: customer.name.trim(),
    customer_email: customer.email.trim().toLowerCase(), customer_phone: customer.phone.trim(),
    address: customer.address.trim(), state: customer.state.trim(), city: customer.city.trim(),
    notes: (customer.notes || '').trim(), items: orderItems, amount_kobo: totalKobo,
    shipping_kobo: shipping, status: 'pending', payment_reference: reference, created_at: now(), paid_at: null,
  }
  await orders.insertOne(order)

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
    await orders.updateOne({ id, status: 'pending' }, { $set: { status: 'payment_failed' } })
    console.error('Paystack initialization failed:', error.message)
    res.status(502).json({ error: 'We could not connect to secure payment. Your order has not been charged. Please try again or contact us.' })
  }
})

app.get('/api/payments/verify', async (req, res) => {
  const reference = req.query.reference
  if (typeof reference !== 'string' || !/^buga_[0-9a-f]{32}$/.test(reference) || !paystackSecret()) return res.status(400).json({ error: 'Payment reference is invalid or payment verification is not configured.' })
  const order = await orders.findOne({ payment_reference: reference })
  if (!order) return res.status(404).json({ error: 'We could not find this order.' })
  if (paidStatuses.includes(order.status)) return res.json({ status: 'success', order_number: order.order_number, customer_name: order.customer_name })
  try {
    const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${paystackSecret()}` }, signal: AbortSignal.timeout(15000) })
    const result = await response.json()
    if (!response.ok || !result.status) throw new Error('Payment could not be verified right now.')
    const transaction = result.data
    if (transaction.status !== 'success' || transaction.amount !== order.amount_kobo || transaction.currency !== 'NGN' || transaction.reference !== order.payment_reference) {
      await orders.updateOne({ id: order.id, status: 'pending' }, { $set: { status: 'payment_failed' } })
      return res.status(402).json({ status: 'failed', error: 'Payment was not completed. Your order has not been confirmed.' })
    }

    const session = client.startSession()
    let paidOrder
    try {
      await session.withTransaction(async () => {
        const current = await orders.findOne({ id: order.id }, { session })
        if (!current) throw new Error('Order not found.')
        if (paidStatuses.includes(current.status)) { paidOrder = current; return }
        for (const item of current.items) {
          if (item.madeToOrder) continue
          const updated = await products.updateOne({ id: item.id, active: true, stock: { $gte: item.quantity } }, { $inc: { stock: -item.quantity } }, { session })
          if (!updated.modifiedCount) throw new Error(`Insufficient stock for ${item.name}.`)
        }
        await orders.updateOne({ id: current.id }, { $set: { status: 'paid', paid_at: now() } }, { session })
        paidOrder = await orders.findOne({ id: current.id }, { session })
      })
    } finally {
      await session.endSession()
    }
    const cleanOrder = publicOrder(paidOrder)
    await sendOrderEmail(cleanOrder).catch((error) => console.error('Order confirmation email failed:', error.message))
    res.json({ status: 'success', order_number: cleanOrder.order_number, customer_name: cleanOrder.customer_name })
  } catch (error) {
    if (error.message.startsWith('Insufficient stock')) {
      await orders.updateOne({ id: order.id }, { $set: { status: 'payment_review' } })
      return res.status(409).json({ status: 'review', error: 'Payment was received, but the order needs our attention. Please contact BÙGÀ with your order number.' })
    }
    console.error('Paystack verification failed:', error.message)
    res.status(502).json({ error: 'Payment verification is temporarily unavailable. Please refresh this page or contact BÙGÀ.' })
  }
})

const customerFromRequest = async (req) => {
  const token = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith('buga_user='))?.slice('buga_user='.length)
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null
  const session = await customerSessions.findOne({ token_hash: hash(token), expires_at: { $gt: new Date() } })
  if (!session) return null
  return customers.findOne({ id: session.customer_id }, { projection: { _id: 0, id: 1, name: 1, email: 1 } })
}
const setCustomerCookie = (res, token) => {
  res.setHeader('Set-Cookie', `buga_user=${token}; HttpOnly; Path=/api/auth; SameSite=Strict; Max-Age=2592000${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`)
}
const clearCustomerCookie = (res) => {
  res.setHeader('Set-Cookie', `buga_user=; HttpOnly; Path=/api/auth; SameSite=Strict; Max-Age=0${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`)
}
const createCustomerSession = async (customer, res) => {
  const token = crypto.randomBytes(32).toString('hex')
  await customerSessions.insertOne({ token_hash: hash(token), customer_id: customer.id, expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) })
  setCustomerCookie(res, token)
  return { id: customer.id, name: customer.name, email: customer.email }
}

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body || {}
  if (!safeString(name, 120) || !isEmail(email) || typeof password !== 'string' || password.length < 10 || password.length > 128) {
    return res.status(400).json({ error: 'Enter your name, a valid email, and a password of at least 10 characters.' })
  }
  const normalizedEmail = email.trim().toLowerCase()
  const salt = crypto.randomBytes(16).toString('hex')
  const customer = {
    id: crypto.randomUUID(), name: name.trim(), email: normalizedEmail,
    password_salt: salt, password_hash: crypto.scryptSync(password, salt, 64).toString('hex'), created_at: now(),
  }
  try {
    await customers.insertOne(customer)
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'An account with this email already exists. Sign in instead.' })
    throw error
  }
  const user = await createCustomerSession(customer, res)
  res.status(201).json({ user })
})

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {}
  if (!isEmail(email) || typeof password !== 'string' || password.length > 128) return res.status(400).json({ error: 'Enter a valid email and password.' })
  const customer = await customers.findOne({ email: email.trim().toLowerCase() })
  if (!customer) return res.status(401).json({ error: 'Email or password is incorrect.' })
  const suppliedHash = crypto.scryptSync(password, customer.password_salt, 64)
  const storedHash = Buffer.from(customer.password_hash, 'hex')
  if (suppliedHash.length !== storedHash.length || !crypto.timingSafeEqual(suppliedHash, storedHash)) return res.status(401).json({ error: 'Email or password is incorrect.' })
  const user = await createCustomerSession(customer, res)
  res.json({ user })
})

app.get('/api/auth/me', async (req, res) => {
  const user = await customerFromRequest(req)
  if (!user) return res.status(401).json({ error: 'Please sign in to your account.' })
  res.json({ user })
})

app.post('/api/auth/logout', async (req, res) => {
  const token = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith('buga_user='))?.slice('buga_user='.length)
  if (token && /^[0-9a-f]{64}$/.test(token)) await customerSessions.deleteOne({ token_hash: hash(token) })
  clearCustomerCookie(res)
  res.status(204).end()
})

app.post('/api/admin/login', async (req, res) => {
  const { email, password } = req.body || {}
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) return res.status(503).json({ error: 'Admin access has not been configured by the store owner.' })
  const adminEmail = process.env.ADMIN_EMAIL.trim().toLowerCase()
  const givenPassword = typeof password === 'string' ? password : ''
  const expected = crypto.scryptSync(process.env.ADMIN_PASSWORD, adminEmail, 64)
  const provided = crypto.scryptSync(givenPassword, adminEmail, 64)
  if (typeof email !== 'string' || email.trim().toLowerCase() !== adminEmail || !crypto.timingSafeEqual(expected, provided)) {
    return res.status(401).json({ error: 'Email or password is incorrect.' })
  }
  const token = crypto.randomBytes(32).toString('hex')
  await adminSessions.insertOne({ token_hash: hash(token), expires_at: new Date(Date.now() + 8 * 60 * 60 * 1000) })
  res.setHeader('Set-Cookie', `buga_admin=${token}; HttpOnly; Path=/api/admin; SameSite=Strict; Max-Age=28800${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`)
  res.json({ authenticated: true, name: process.env.ADMIN_NAME?.trim() || 'Admin' })
})

async function requireAdmin(req, res, next) {
  const token = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith('buga_admin='))?.slice('buga_admin='.length)
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return res.status(401).json({ error: 'Please sign in again.' })
  try {
    const session = await adminSessions.findOne({ token_hash: hash(token), expires_at: { $gt: new Date() } })
    if (!session) return res.status(401).json({ error: 'Your admin session has expired. Please sign in again.' })
    next()
  } catch (error) { next(error) }
}

app.use('/api/admin', requireAdmin)
app.get('/api/admin/products', async (_req, res) => {
  const rows = await products.find({}).sort({ created_at: -1 }).toArray()
  res.json(rows.map((row) => ({ ...publicProduct(row), active: Boolean(row.active) })))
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
app.post('/api/admin/products', async (req, res) => {
  const { name, category, price, description, images, sizes, colors, stock, madeToOrder, tag } = req.body || {}
  if (!safeString(name, 120) || !safeString(category, 60) || !Number.isSafeInteger(price) || price < 1 || !safeString(description, 3000) || !Array.isArray(sizes) || !sizes.length || sizes.length > 20 || sizes.some((item) => !safeString(item, 20)) || !Array.isArray(colors) || !colors.length || colors.length > 20 || colors.some((item) => !safeString(item, 50)) || !Number.isInteger(stock) || stock < 0 || !Array.isArray(images) || !images.length || images.length > 8 || images.some((item) => typeof item !== 'string' || item.length > 1000) || typeof madeToOrder !== 'boolean') {
    return res.status(400).json({ error: 'Product details are invalid. Please check the name, price, stock, images, sizes, and colours.' })
  }
  const id = crypto.randomUUID()
  const record = { id, name: name.trim(), category: category.trim(), price, description: description.trim(), images, sizes, colors, stock, made_to_order: madeToOrder, tag: safeString(tag, 50) ? tag.trim() : 'New arrival', active: true, created_at: now() }
  await products.insertOne(record)
  res.status(201).json(publicProduct(record))
})
app.put('/api/admin/products/:id', async (req, res) => {
  const existing = await products.findOne({ id: req.params.id })
  if (!existing) return res.status(404).json({ error: 'Product not found.' })
  const body = req.body || {}
  const values = {
    name: body.name ?? existing.name, category: body.category ?? existing.category,
    price: body.price ?? existing.price, description: body.description ?? existing.description,
    images: body.images ?? existing.images, sizes: body.sizes ?? existing.sizes,
    colors: body.colors ?? existing.colors, stock: body.stock ?? existing.stock,
    madeToOrder: body.madeToOrder ?? existing.made_to_order, tag: body.tag ?? existing.tag,
  }
  if (!safeString(values.name, 120) || !safeString(values.category, 60) || !Number.isSafeInteger(values.price) || values.price < 1 || !safeString(values.description, 3000) || !Array.isArray(values.sizes) || !values.sizes.length || values.sizes.length > 20 || values.sizes.some((item) => !safeString(item, 20)) || !Array.isArray(values.colors) || !values.colors.length || values.colors.length > 20 || values.colors.some((item) => !safeString(item, 50)) || !Number.isInteger(values.stock) || values.stock < 0 || !Array.isArray(values.images) || !values.images.length || values.images.length > 8 || values.images.some((item) => typeof item !== 'string' || item.length > 1000) || typeof values.madeToOrder !== 'boolean' || !safeString(values.tag, 50)) return res.status(400).json({ error: 'Product details are invalid.' })
  const { madeToOrder, ...fields } = values
  await products.updateOne({ id: req.params.id }, { $set: { ...fields, made_to_order: madeToOrder } })
  const updated = await products.findOne({ id: req.params.id })
  res.json(publicProduct(updated))
})
app.delete('/api/admin/products/:id', async (req, res) => {
  const result = await products.updateOne({ id: req.params.id }, { $set: { active: false } })
  if (!result.matchedCount) return res.status(404).json({ error: 'Product not found.' })
  res.status(204).end()
})

app.get('/api/admin/orders', async (_req, res) => {
  const result = await orders.find({}).sort({ created_at: -1 }).limit(200).toArray()
  res.json(result.map(publicOrder))
})
app.patch('/api/admin/orders/:id', async (req, res) => {
  const allowed = ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'payment_failed', 'payment_review']
  if (!allowed.includes(req.body?.status)) return res.status(400).json({ error: 'This order status is not valid.' })
  const result = await orders.updateOne({ id: req.params.id }, { $set: { status: req.body.status } })
  if (!result.matchedCount) return res.status(404).json({ error: 'Order not found.' })
  res.json(publicOrder(await orders.findOne({ id: req.params.id })))
})
app.get('/api/admin/stats', async (_req, res) => {
  const [paidOrders, revenueRows, activeProducts, lowStock, activeSubscribers] = await Promise.all([
    orders.countDocuments({ status: { $in: paidStatuses } }),
    orders.aggregate([{ $match: { status: { $in: paidStatuses } } }, { $group: { _id: null, total: { $sum: '$amount_kobo' } } }]).toArray(),
    products.countDocuments({ active: true }),
    products.countDocuments({ active: true, made_to_order: false, stock: { $lte: 3 } }),
    subscribers.countDocuments({ active: true }),
  ])
  res.json({ paidOrders, revenueKobo: revenueRows[0]?.total || 0, activeProducts, lowStock, subscribers: activeSubscribers })
})

app.get('/api/admin/settings', async (_req, res) => res.json({
  lagosFee: Number(await setting('lagos_fee')) / 100,
  nationalFee: Number(await setting('national_fee')) / 100,
  freeShippingThreshold: Number(await setting('free_shipping_threshold')) / 100,
  deliveryPolicy: await setting('delivery_policy'),
}))
app.put('/api/admin/settings', async (req, res) => {
  const { lagosFee, nationalFee, freeShippingThreshold, deliveryPolicy } = req.body || {}
  if (![lagosFee, nationalFee, freeShippingThreshold].every((value) => Number.isSafeInteger(value) && value >= 0 && value <= 10000000) || !safeString(deliveryPolicy, 1200)) return res.status(400).json({ error: 'Shipping settings are invalid.' })
  const values = { lagos_fee: String(lagosFee * 100), national_fee: String(nationalFee * 100), free_shipping_threshold: String(freeShippingThreshold * 100), delivery_policy: deliveryPolicy.trim() }
  await settings.bulkWrite(Object.entries(values).map(([key, value]) => ({ updateOne: { filter: { key }, update: { $set: { value }, $setOnInsert: { key } }, upsert: true } })))
  res.json({ lagosFee, nationalFee, freeShippingThreshold, deliveryPolicy: deliveryPolicy.trim() })
})

app.post('/api/admin/logout', requireAdmin, async (req, res) => {
  const token = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith('buga_admin='))?.slice('buga_admin='.length)
  if (token) await adminSessions.deleteOne({ token_hash: hash(token) })
  res.setHeader('Set-Cookie', `buga_admin=; HttpOnly; Path=/api/admin; SameSite=Strict; Max-Age=0${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`)
  res.status(204).end()
})

app.use('/uploads', express.static(uploadDirectory, { maxAge: '1d' }))
if (fs.existsSync(path.join(root, 'dist'))) {
  app.use(express.static(path.join(root, 'public'), { maxAge: '1d' }))
  app.use(express.static(path.join(root, 'dist'), { maxAge: '1h' }))
  app.get(/.*/, (_req, res) => res.sendFile(path.join(root, 'dist', 'index.html')))
}

app.use((error, _req, res, next) => {
  void next
  if (error instanceof multer.MulterError) return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: 'Images must be at most 5 MB each, with up to 8 images per upload.' })
  if (error.message === 'Upload JPEG, PNG, or WebP images only.') return res.status(400).json({ error: error.message })
  if (error instanceof SyntaxError && 'body' in error) return res.status(400).json({ error: 'Request body must be valid JSON.' })
  console.error('Unhandled API error:', error.message)
  res.status(500).json({ error: 'Something went wrong. Please try again.' })
})

const port = Number(process.env.PORT || 3000)
async function start() {
  await client.connect()
  await initializeDatabase()
  app.listen(port, () => console.log(`BÙGÀ API connected to MongoDB and listening on port ${port}`))
}
start().catch(async (error) => {
  console.error('Could not connect to MongoDB:', error.message)
  await client.close().catch(() => {})
  process.exitCode = 1
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await client.close().catch(() => {})
    process.exit(0)
  })
}
