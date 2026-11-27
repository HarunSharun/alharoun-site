import { useRef } from 'react'

// 3D model credits. Every model is from Sketchfab under CC BY 4.0, which allows commercial use as long as
// the author is credited. Keep this list in step with the models actually used on the site.
const CC_BY = { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' }

const CREDITS = [
  {
    group: 'Build page and home page',
    items: [
      {
        title: 'Mercedes Benz G-Class Amg G 63',
        author: 'JustRashen',
        note: 'Main car',
        url: 'https://sketchfab.com/3d-models/mercedes-benz-g-class-amg-g-63-3f7e69ff229e4c56a5dc69ce273993b0',
      },
      {
        title: 'Mercedes-Benz C-Class 2020',
        author: 'ItsDiyor',
        url: 'https://sketchfab.com/3d-models/mercedes-benz-c-class-2020-19d59344b7554e6ab614a6cc02e7ad0a',
      },
      {
        title: 'Mercedes-Benz GLA-Class 2020',
        author: 'ItsDiyor',
        url: 'https://sketchfab.com/3d-models/mercedes-benz-gla-class-2020-ab7b5df3ba634f38a14effde3d542466',
      },
      {
        title: 'Mercedes Benz C63 AMG',
        author: 'LuizZed36',
        url: 'https://sketchfab.com/3d-models/mercedes-benz-c63-amg-38eb721c70d34046a60ef7a8984024c5',
      },
      {
        title: 'Mercedes-Benz S-Class 2020',
        author: 'ItsDiyor',
        url: 'https://sketchfab.com/3d-models/mercedes-benz-s-class-2020-d5eb89fc81c84ccaacaad82a833fd0bb',
      },
      {
        title: 'Mercedes AMG GT Black Series Tyre',
        author: 'mughulsameer',
        url: 'https://sketchfab.com/3d-models/mercedes-amg-gt-black-series-tyre-150ac3b9d8ad4b5da710c8ce474bc6b3',
      },
      {
        // The odd spelling in the address is Sketchfab's own; the link is correct.
        title: 'Mercedes_ Benz G-class Brabus',
        author: 'Es-star kings',
        note: 'Spoiler only',
        url: 'https://sketchfab.com/3d-models/mercesdes--benz-g-class-brabus-b19805ec913240e29a410910e655f2fe',
      },
    ],
  },
  {
    // Still used by the Guess the car game, so these stay credited.
    group: 'Guess the car game',
    items: [
      { title: 'Mercedes-Benz 300sl Gullwing | www.vecarz.com', author: 'vecarz', url: 'https://skfb.ly/p8HoB' },
      { title: 'Mercedes-Benz SSK', author: 'freeReef', url: '' },
      { title: 'Mercedes-Benz W196', author: 'The_Nuke_Remolacha', url: '' },
      { title: 'Mercedes-Benz CLK GTR', author: 'Dave Love SketchFab', url: 'https://skfb.ly/pLHO8' },
    ],
  },
]

export default function CreditsButton() {
  const ref = useRef(null)
  const open = () => ref.current?.showModal()
  const close = () => ref.current?.close()

  return (
    <>
      <button type="button" className="credits-btn" onClick={open}>
        Credits
      </button>

      {/* Native dialog: Escape closes it and focus stays inside while open. A click on the backdrop closes it too. */}
      <dialog
        ref={ref}
        className="credits-dialog"
        aria-labelledby="credits-title"
        onClick={(e) => e.target === e.currentTarget && close()}
      >
        <div className="credits-inner">
          <div className="credits-head">
            <h2 id="credits-title">Credits</h2>
            <button type="button" className="credits-close" onClick={close} aria-label="Close credits">
              ×
            </button>
          </div>

          <p className="credits-intro">
            3D models from Sketchfab, licensed under Creative Commons Attribution (CC BY), and modified for web use.
          </p>

          {CREDITS.map((g) => (
            <section key={g.group} className="credits-group">
              <p className="eyebrow">{g.group}</p>
              <ul>
                {g.items.map((c) => (
                  <li key={c.title}>
                    <span className="credits-title">
                      {c.url ? (
                        <a href={c.url} target="_blank" rel="noreferrer">
                          {c.title}
                        </a>
                      ) : (
                        c.title
                      )}
                      {c.note && <span className="credits-note"> · {c.note}</span>}
                    </span>
                    <span className="credits-meta">
                      by {c.author} ·{' '}
                      <a href={CC_BY.url} target="_blank" rel="noreferrer">
                        {CC_BY.name}
                      </a>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <p className="credits-disclaimer">
            Car models are shown for entertainment, and prices are estimates.
          </p>
        </div>
      </dialog>
    </>
  )
}
