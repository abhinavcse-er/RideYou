export default function HeroSection({onChooseRole=()=>{}}) {
  return <section className="simple-home wrap" aria-labelledby="hero-title">
    <div className="simple-home-heading">
      <span className="eyebrow">BIHAR KI APNI GAADI BOOKING SERVICE</span>
      <h1 id="hero-title">RideYou mein <em>aapka swagat hai</em></h1>
      <p>Batayein, aap kya karna chahte hain? Neeche sahi button dabayein.</p>
    </div>
    <div className="simple-home-choices">
      <a className="simple-choice customer-choice" href="#vehicles">
        <span className="simple-choice-icon" aria-hidden="true">🚕</span>
        <span className="simple-choice-title">Mujhe gaadi chahiye</span>
        <span className="simple-choice-desc">Gaadi dekhein aur booking karein</span>
        <span className="simple-choice-action">BOOKING KAREIN →</span>
      </a>
      <button className="simple-choice owner-choice" type="button" onClick={()=>onChooseRole('owner')}>
        <span className="simple-choice-icon" aria-hidden="true">🚙</span>
        <span className="simple-choice-title">Mere paas gaadi hai</span>
        <span className="simple-choice-desc">Apni gaadi register karein</span>
        <span className="simple-choice-action">GAADI JODEIN →</span>
      </button>
      <button className="simple-choice admin-choice" type="button" onClick={()=>onChooseRole('admin')}>
        <span className="simple-choice-icon" aria-hidden="true">🔐</span>
        <span className="simple-choice-title">Admin login</span>
        <span className="simple-choice-desc">Booking aur drivers manage karein</span>
        <span className="simple-choice-action">ADMIN KHOLEN →</span>
      </button>
    </div>
    <div className="simple-home-help"><span>✓</span> Bahut aasan booking · Sirf 4-wheelers · Local support</div>
  </section>;
}
