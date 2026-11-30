export default function HeroSection() {
  return <section className="simple-home wrap" aria-labelledby="hero-title">
    <div className="simple-home-heading">
      <span className="eyebrow">BIHAR KI APNI GAADI BOOKING SERVICE</span>
      <h1 id="hero-title">RideYou mein <em>aapka swagat hai</em></h1>
      <p>Batayein, aap kya karna chahte hain? Neeche sahi button dabayein.</p>
    </div>
    <div className="simple-home-choices">
      <a className="simple-choice customer-choice" href="#booking">
        <span className="simple-choice-icon" aria-hidden="true">🚕</span>
        <span className="simple-choice-title">Mujhe gaadi chahiye</span>
        <span className="simple-choice-desc">Gaadi dekhein aur booking karein</span>
        <span className="simple-choice-action">BOOKING KAREIN →</span>
      </a>
      <a className="simple-choice owner-choice" href="#workspace" onClick={() => {}}>
        <span className="simple-choice-icon" aria-hidden="true">🚙</span>
        <span className="simple-choice-title">Mere paas gaadi hai</span>
        <span className="simple-choice-desc">Driver / gaadi malik apni gaadi jodein</span>
        <span className="simple-choice-action">GAADI JODEIN →</span>
      </a>
      <a className="simple-choice admin-choice" href="#workspace">
        <span className="simple-choice-icon" aria-hidden="true">🔐</span>
        <span className="simple-choice-title">Admin login</span>
        <span className="simple-choice-desc">Booking aur driver manage karein</span>
        <span className="simple-choice-action">ADMIN KHOLEN →</span>
      </a>
    </div>
    <div className="simple-home-help"><span>✓</span> Bahut aasan booking · Sirf 4-wheelers · Local support</div>
  </section>;
}
