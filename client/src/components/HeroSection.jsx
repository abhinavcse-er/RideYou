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
      <div className="ry-hero-art" role="img" aria-label="चार पहिया SUV का चित्र">
        <div className="ry-art-sun"></div><div className="ry-art-hill ry-art-hill-back"></div><div className="ry-art-hill ry-art-hill-front"></div>
        <img className="ry-car-photo" src="https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=1400&q=85" alt="Premium four-wheel SUV ready for a journey in India"/>\n        {/*
          <ellipse cx="390" cy="318" rx="290" ry="28" fill="#173d2a" opacity=".18"/>
          <path d="M115 257 L145 194 Q159 169 198 162 L287 145 Q321 94 378 91 L505 94 Q551 97 583 147 L642 176 Q674 191 683 229 L691 273 L660 294 L112 294 L91 275 Z" fill="#fdfdf8" stroke="#174b31" strokeWidth="9" strokeLinejoin="round"/>
          <path d="M302 145 Q330 107 379 105 L498 108 Q529 111 552 150 Z" fill="#8bb4ad" stroke="#174b31" strokeWidth="7"/>
          <path d="M291 153 L285 240 L174 240 L202 183 Q214 166 242 161 Z" fill="#b6d4ce" stroke="#174b31" strokeWidth="7"/>
          <path d="M566 162 L630 190 Q652 200 659 229 L569 229 Z" fill="#b6d4ce" stroke="#174b31" strokeWidth="7"/>
          <path d="M105 249 L177 249 M585 249 L681 249" stroke="#e7ad2c" strokeWidth="12" strokeLinecap="round"/>
          <rect x="117" y="255" width="65" height="24" rx="9" fill="#e7ad2c"/><rect x="615" y="255" width="58" height="24" rx="9" fill="#e7ad2c"/>
          <circle cx="226" cy="292" r="52" fill="#18251e"/><circle cx="226" cy="292" r="27" fill="#d8ddd5" stroke="#fff" strokeWidth="7"/>
          <circle cx="570" cy="292" r="52" fill="#18251e"/><circle cx="570" cy="292" r="27" fill="#d8ddd5" stroke="#fff" strokeWidth="7"/>
          <path d="M355 254 H502" stroke="#d7ded6" strokeWidth="8" strokeLinecap="round"/>
          <rect x="390" y="265" width="92" height="27" rx="5" fill="#fff" stroke="#174b31" strokeWidth="3"/><text x="436" y="284" fontSize="16" fontWeight="800" textAnchor="middle" fill="#174b31">RIDEYOU</text>
        */}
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