export default function HeroSection({onChooseRole=()=>{}}) {
  return <section className="simple-home wrap" aria-labelledby="hero-title">
    <div className="simple-home-heading">
      <span className="eyebrow">BIHAR KI APNI GAADI BOOKING SERVICE</span>
      <h1 id="hero-title">RideYou में आपका स्वागत है</h1>
      <p>आपको क्या करना है? नीचे एक बटन दबाएँ।</p>
    </div>
    <div className="simple-home-choices">
      <a className="simple-choice customer-choice" href="#booking">
        <span className="simple-choice-icon" aria-hidden="true">🚕</span>
        <span className="simple-choice-title">मुझे गाड़ी चाहिए</span>
        <span className="simple-choice-desc">यहाँ दबाकर गाड़ी बुक करें</span>
        <span className="simple-choice-action">गाड़ी बुक करें</span>
      </a>
      <button className="simple-choice owner-choice" type="button" onClick={()=>onChooseRole('owner')}>
        <span className="simple-choice-icon" aria-hidden="true">🚙</span>
        <span className="simple-choice-title">मेरे पास गाड़ी है</span>
        <span className="simple-choice-desc">अपनी गाड़ी का नाम लिखें और जोड़ें</span>
        <span className="simple-choice-action">गाड़ी जोड़ें</span>
      </button>
      <button className="simple-choice admin-choice" type="button" onClick={()=>onChooseRole('admin')}>
        <span className="simple-choice-icon" aria-hidden="true">🔐</span>
        <span className="simple-choice-title">एडमिन</span>
        <span className="simple-choice-desc">बुकिंग और गाड़ी का काम संभालें</span>
        <span className="simple-choice-action">एडमिन लॉगिन</span>
      </button>
    </div>
    <div className="simple-home-help"><span>✓</span> आसान बुकिंग · सिर्फ चार पहिया गाड़ियाँ</div>
  </section>;
}
