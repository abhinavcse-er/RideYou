import biharHero from '../assets/rideyou-bihar-hero.svg';

export default function HeroSection({onChooseRole=()=>{}}) {
  return <section className="ry-home" aria-labelledby="hero-title">
    <div className="ry-hero wrap">
      <div className="ry-hero-copy">
        <span className="ry-location-label"><span className="ry-pin">⌖</span> बिहार की अपनी गाड़ी बुकिंग सेवा</span>
        <h1 id="hero-title">सफर आपका,<br/><em>गाड़ी हमारी।</em></h1>
        <p>आसानी से चार पहिया गाड़ी बुक करें या अपनी गाड़ी RideYou पर जोड़ें।</p>
        <a className="ry-primary-link" href="#booking">गाड़ी बुक करें <span>→</span></a>
        <small>सुरक्षित बुकिंग · आसान प्रक्रिया · सिर्फ चार पहिया गाड़ियाँ</small>
      </div>
      <div className="ry-hero-art" role="img" aria-label="बिहार की विरासत, नदी और चार पहिया SUV के साथ RideYou यात्रा">
        <img className="ry-car-photo" src={biharHero} alt="बिहार की नदी और ऐतिहासिक धरोहर के पास RideYou SUV" />
        <div className="ry-art-caption"><b>आपकी यात्रा, हमारी जिम्मेदारी</b><span>बिहार में आसान चार पहिया बुकिंग</span></div>
      </div>
    </div>
    <div className="ry-role-grid wrap">
      <a className="ry-role-card" href="#booking"><span className="ry-role-symbol">⌕</span><b>ग्राहक</b><p>अपनी यात्रा के लिए गाड़ी खोजें</p><span className="ry-role-action">गाड़ी बुक करें <i>→</i></span></a>
      <button className="ry-role-card" type="button" onClick={()=>onChooseRole('owner')}><span className="ry-role-symbol">▱</span><b>गाड़ी मालिक</b><p>अपनी गाड़ी की जानकारी और फोटो जोड़ें</p><span className="ry-role-action">गाड़ी जोड़ें <i>→</i></span></button>
      <button className="ry-role-card" type="button" onClick={()=>onChooseRole('admin')}><span className="ry-role-symbol">◇</span><b>एडमिन</b><p>बुकिंग और गाड़ियों का प्रबंधन</p><span className="ry-role-action">एडमिन लॉगिन <i>→</i></span></button>
    </div>
    <div className="ry-location-strip wrap"><span>⌖ अपनी लोकेशन चुनें</span><span className="ry-location-separator"></span><span>▦ मैप पर लोकेशन देखें <small>Google Maps जोड़ने के बाद उपलब्ध</small></span></div>
  </section>;
}
