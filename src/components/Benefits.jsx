import '../styles/Benefits.css'

export default function Benefits() {
  return (
    <section className="benefits-section">
      <div className="benefits-header">
        <h2 className="benefits-heading">Uncompromising Standards</h2>
        <p className="benefits-sub">
          Every natural gemstone and silver setting crafted with timeless heritage techniques.
        </p>
      </div>

      <div className="benefits-container">
        <div className="bento-card card-wide">
          <div>
            <span className="bento-tag">Natural Origin</span>
            <h3 className="bento-title">Natural Gemstones</h3>
            <p className="bento-desc">
              Each natural stone has its own colour and character.
            </p>
          </div>
        </div>

        <div className="bento-card card-compact">
          <div>
            <span className="bento-tag">Purity</span>
            <h3 className="bento-title">Pure Stirling silver</h3>
            <p className="bento-desc">
              Our silver jewellery is crafted in Pure Stirling silver.
            </p>
          </div>
        </div>

        <div className="bento-card card-half">
          <div>
            <span className="bento-tag">Custom Finishes</span>
            <h3 className="bento-title">Master Handcrafting</h3>
            <p className="bento-desc">
              Discuss the setting, proportions and finish when planning your design.
            </p>
          </div>
        </div>

        <div className="bento-card card-half">
          <div>
            <span className="bento-tag">Client Trust</span>
            <h3 className="bento-title">Bespoke Excellence</h3>
            <p className="bento-desc">
              Share your preferred size, stone and setting when requesting a custom piece.
            </p>
          </div>

        </div>
      </div>
    </section>
  )
}