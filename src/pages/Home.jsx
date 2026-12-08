import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { whatsappLink, CONTACT, telLink } from '../config.js'
import HeroShowcase from '../components/HeroShowcase.jsx'
import Picture from '../components/Picture.jsx'
import Reveal from '../components/Reveal.jsx'
import { CheckIcon } from '../components/Icons.jsx'

// ---- Content you can edit ---------------------------------------------------

const PILLARS = [
  { title: 'Build', text: 'Customize paint, wheels and parts. Share your build.', to: '/build', cta: 'Open the builder' },
  { title: 'Play', text: 'Guess the Mercedes: a new car every day. Keep your streak.', to: '/guess', cta: 'Play today' },
  { title: 'Buy', text: 'Sourced, duty-paid, delivered. Message us on WhatsApp.', to: '/inventory', cta: 'Browse cars' },
]

const STEPS = [
  {
    title: 'Choose or build your car',
    text: 'Pick a car we have found, or build your dream spec in our 3D builder and send it to us.',
  },
  {
    title: 'We source and inspect it',
    text: 'We find the car, check its history and VIN, and inspect it before any money moves.',
  },
  {
    title: 'Duty-paid delivery to Abuja',
    text: 'We clear customs, pay the duty and hand you the keys in Abuja with all the papers.',
  },
]

const PROMISES = [
  { title: 'Checked papers', text: 'Customs, duty and ownership documents verified before you pay.' },
  { title: 'Inspected cars', text: 'Every car is inspected and its VIN history checked.' },
  { title: 'Honest pricing', text: 'One clear price with duty included. No surprise fees later.' },
  { title: 'Delivery in Abuja', text: 'We hand over the keys in Abuja, with every paper in order.' },
]

// Trust proof. Put a file in /public/trust/ and set `img: '/trust/your-file.jpg'`.
// While `img` is empty, a placeholder box is shown instead.
const PROOF = [
  { label: 'Real photos', text: 'Photos of cars we have delivered.', img: '' },
  { label: 'Customs papers', text: 'Duty and clearing documents for every car.', img: '' },
  { label: 'VIN check', text: 'Full history report before you pay.', img: '' },
]

// Featured cars for sale. Photos live in /public/cars/ (run `npm run images` after adding new ones).
// PRICES ARE STILL PLACEHOLDERS: set the real ones before going live.
const FEATURED = [
  { name: 'Mercedes-AMG G 63', priceFrom: 250000000, img: '/cars/g63-white.jpg' },
  { name: '2020 Mercedes-AMG GLE 53', priceFrom: 120000000, img: '/cars/gle-coupe-white.jpg' },
  { name: '2023 Mercedes-Benz C 300', priceFrom: 60000000, img: '/cars/c-class-white.jpg' },
]

const FAQS = [
  {
    q: 'What does "duty-paid" mean?',
    a: 'The import duty and customs clearing are already included. The price we agree is the price you pay to drive the car in Abuja.',
  },
  {
    q: 'How long does it take?',
    a: 'Usually a few weeks from when you confirm the car, depending on where it is sourced. We keep you updated on WhatsApp the whole way.',
  },
  {
    q: 'Can I see the car before I pay?',
    a: 'Yes. You get photos, videos, a VIN history report and the inspection results before any payment.',
  },
  {
    q: 'Do you only sell Mercedes-Benz?',
    a: 'Mercedes-Benz is our focus. Message us if you are looking for something specific.',
  },
]

// -----------------------------------------------------------------------------

const naira = (n) => '₦' + n.toLocaleString('en-NG')

// Shows the photo if there is one, otherwise a labelled placeholder box.
function Photo({ src, label }) {
  if (src) return <Picture className="photo" src={src} alt={label} />
  return (
    <div className="photo photo-placeholder" role="img" aria-label={`${label} (placeholder)`}>
      <span>{label}</span>
    </div>
  )
}

function SectionHead({ eyebrow, title, id, children }) {
  return (
    <Reveal className="section-head">
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={id}>{title}</h2>
      {children && <p className="lead">{children}</p>}
    </Reveal>
  )
}

// Photos that slide behind the text bands. Photos live in /public/cars/ (run `npm run images`
// after adding new ones). `focus` is the part of the photo kept in view (left% top%).
const BAND_PHOTOS = [
  { src: '/cars/band-1.jpg', focus: '40% 52%' },
  { src: '/cars/band-2.jpg', focus: '50% 66%' },
  { src: '/cars/band-3.jpg', focus: '55% 22%' },
  { src: '/cars/band-4.jpg', focus: '50% 55%' },
  { src: '/cars/band-5.jpg', focus: '55% 62%' },
]
const BAND_SECONDS = 6 // how long each photo stays before sliding to the next

// Slides through the photos, one after another, looping. Pauses when the band is off-screen
// or the tab is hidden.
function BandSlides({ photos, start = 0 }) {
  const [{ index, prev }, setSlide] = useState({ index: start % photos.length, prev: null })
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    let visible = false
    let timer = null
    const stop = () => {
      clearInterval(timer)
      timer = null
    }
    const run = () => {
      if (timer || !visible || document.hidden) return
      timer = setInterval(() => {
        setSlide(({ index: i }) => ({ index: (i + 1) % photos.length, prev: i }))
      }, BAND_SECONDS * 1000)
    }
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) run()
      else stop()
    })
    io.observe(el)
    const onVis = () => (document.hidden ? stop() : run())
    document.addEventListener('visibilitychange', onVis)
    return () => {
      stop()
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [photos.length])

  return (
    <div className="band-slides" ref={ref} aria-hidden="true">
      {photos.map((p, i) => (
        <div
          key={p.src}
          className={`band-slide${i === index ? ' is-current' : ''}${i === prev ? ' is-prev' : ''}`}
        >
          <Picture className="band-img" src={p.src} alt="" style={{ objectPosition: p.focus }} />
        </div>
      ))}
    </div>
  )
}

// Full-width photo band between content blocks.
function ImageBand({ photos, start, eyebrow, line, children }) {
  return (
    <section className="band">
      <BandSlides photos={photos} start={start} />
      <div className="band-shade" aria-hidden="true" />
      <Reveal className="container band-text">
        <p className="eyebrow">{eyebrow}</p>
        <p className="band-line">{line}</p>
        {children}
      </Reveal>
    </section>
  )
}

export default function Home() {
  return (
    <main>
      {/* Hero */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-glow" aria-hidden="true" />
        <div className="container hero-inner">
          <div className="hero-text">
            <p className="eyebrow">Mercedes culture</p>
            <h1 id="hero-title" className="display">Mercedes-Benz, duty-paid. Sourced for Abuja.</h1>
            <p className="lead">
              Build your dream Mercedes. Play the daily game. When you're ready, we help you get it.
            </p>
            <div className="btn-row">
              <Link to="/inventory" className="btn">Browse Cars</Link>
              <a
                className="btn btn-ghost"
                href={whatsappLink("Hi Al Haroun, I'd like to buy a Mercedes.")}
                target="_blank"
                rel="noopener noreferrer"
              >
                Chat on WhatsApp
              </a>
            </div>
          </div>
          <div className="hero-car">
            {/* Rotating 3D cars. Edit the list in src/data/showcase.js */}
            <HeroShowcase />
          </div>
        </div>
        <a href="#intro" className="scroll-cue" aria-label="Scroll to content">
          <span />
        </a>
      </section>

      {/* Build / Play / Buy */}
      <section id="intro" className="section section-tight">
        <div className="container pillars">
          {PILLARS.map((p, i) => (
            <Reveal key={p.title} className="pillar" delay={i * 100}>
              <h3>{p.title}</h3>
              <p className="muted">{p.text}</p>
              <Link to={p.to} className="link-u caption-link">{p.cta}</Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* About */}
      <section id="about" className="section">
        <div className="container split">
          <SectionHead eyebrow="About Al Haroun" title="A better way to buy a Mercedes-Benz in Nigeria" />
          <Reveal className="prose" delay={100}>
            <p>
              Al Haroun started with a simple idea: buying a Mercedes-Benz in Nigeria should feel as good as driving
              one. Too many buyers deal with unclear papers, surprise costs and cars that look nothing like the
              photos.
            </p>
            <p>
              So we do it differently. We source foreign used cars and hand-pick restoration projects found here at
              home, check every document, inspect every car and deliver it duty-paid in Abuja. You see everything
              before you pay, and we stay on WhatsApp with you the whole way.
            </p>
          </Reveal>
        </div>
      </section>

      <ImageBand
        photos={BAND_PHOTOS}
        eyebrow="Sourced for Abuja"
        line="Every car checked, cleared and delivered, ready for the road."
      />

      {/* How it works */}
      <section className="section" aria-labelledby="how-title">
        <div className="container">
          <SectionHead eyebrow="How it works" title="From your phone to your driveway" id="how-title" />
          <ol className="steps">
            {STEPS.map((step, i) => (
              <Reveal as="li" key={step.title} className="step" delay={i * 120}>
                <span className="step-num">{String(i + 1).padStart(2, '0')}</span>
                <h3>{step.title}</h3>
                <p className="muted">{step.text}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* Our Promise */}
      <section className="section section-alt" aria-labelledby="promise-title">
        <div className="container">
          <SectionHead eyebrow="Our promise" title="What you can count on" id="promise-title" />
          <ul className="promises">
            {PROMISES.map((p, i) => (
              <Reveal as="li" key={p.title} className="promise" delay={i * 100}>
                <CheckIcon className="promise-icon" width={28} height={28} />
                <h3>{p.title}</h3>
                <p className="muted">{p.text}</p>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* Featured cars */}
      <section className="section" aria-labelledby="featured-title">
        <div className="container">
          <SectionHead eyebrow="Featured" title="Cars we can source now" id="featured-title" />
          <div className="card-grid featured">
            {FEATURED.map((car, i) => (
              <Reveal key={car.name} className="card card-media car-card" delay={i * 100}>
                <div className="media-frame">
                  <Photo src={car.img} label={car.name} />
                </div>
                <div className="card-body">
                  <h3>{car.name}</h3>
                  <p className="price">
                    <span className="caption">From</span> {naira(car.priceFrom)}
                  </p>
                  <a
                    className="btn btn-ghost btn-block"
                    href={whatsappLink(`Hi Al Haroun, I'm interested in the ${car.name}.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Ask on WhatsApp
                  </a>
                </div>
              </Reveal>
            ))}
          </div>
          <div className="section-cta">
            <Link to="/inventory" className="btn">Browse Cars</Link>
          </div>
        </div>
      </section>

      <ImageBand
        photos={BAND_PHOTOS}
        start={2}
        eyebrow="Your next Mercedes"
        line="Tell us what you want. We'll find it, check it and bring it home."
      >
        <a
          className="btn"
          href={whatsappLink("Hi Al Haroun, I'm looking for a Mercedes.")}
          target="_blank"
          rel="noopener noreferrer"
        >
          Chat on WhatsApp
        </a>
      </ImageBand>

      {/* Trust / proof */}
      <section className="section" aria-labelledby="trust-title">
        <div className="container">
          <SectionHead eyebrow="Proof, not promises" title="See the paperwork before you pay" id="trust-title" />
          <div className="card-grid">
            {PROOF.map((item, i) => (
              <Reveal key={item.label} className="card card-media" delay={i * 100}>
                <div className="media-frame">
                  <Photo src={item.img} label={item.label} />
                </div>
                <div className="card-body">
                  <h3>{item.label}</h3>
                  <p className="muted">{item.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Game teaser */}
      <section className="section section-tight">
        <div className="container">
          <Reveal>
            <Link to="/guess" className="teaser">
              <div>
                <p className="eyebrow">Daily game</p>
                <h2>Guess the Mercedes</h2>
                <p className="muted">A new car every day. How long can you keep your streak?</p>
              </div>
              <span className="btn btn-ghost">Play today's car</span>
            </Link>
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section className="section" aria-labelledby="faq-title">
        <div className="container split">
          <SectionHead eyebrow="FAQ" title="Questions people ask" id="faq-title" />
          <Reveal className="faq" delay={100}>
            {FAQS.map((item) => (
              <details key={item.q} className="faq-item">
                <summary>{item.q}</summary>
                <p className="muted">{item.a}</p>
              </details>
            ))}
          </Reveal>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="section section-alt" aria-labelledby="contact-title">
        <div className="container split">
          <SectionHead eyebrow="Contact" title="Visit or message us" id="contact-title" />

          <div>
            <Reveal as="dl" className="contact-list" delay={100}>
              <div>
                <dt>Address</dt>
                <dd>{CONTACT.address || 'Abuja, Nigeria'}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>
                  <a className="link-u" href={telLink(CONTACT.phone)}>{CONTACT.phone}</a>
                </dd>
              </div>
              <div>
                <dt>WhatsApp</dt>
                <dd>
                  <a
                    className="link-u"
                    href={whatsappLink("Hi Al Haroun, I'd like to know more.")}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Chat with us
                  </a>
                </dd>
              </div>
            </Reveal>
            <Reveal as="p" className="contact-note muted" delay={150}>
              Message us on WhatsApp and we'll reply as soon as we can.
            </Reveal>
          </div>
        </div>
      </section>
    </main>
  )
}
