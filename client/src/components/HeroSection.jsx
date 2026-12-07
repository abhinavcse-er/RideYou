import Icon from './Icon.jsx';
import biharHero from '../assets/rideyou-bihar-banner.webp.png';

export default function HeroSection({onChooseRole=()=>{}}) {
  return <section className="ry-home" aria-labelledby="hero-title">
    <div className="ry-hero wrap">
      <div className="ry-hero-copy">
        <span className="ry-location-label"><Icon className="ry-pin" name="map" size={16}/> बिहार की अपनी गाड़ी बुकिंग सेवा</span>
        <h1 id="hero-title">सफर आपका,<br/><em>गाड़ी हमारी।</em></h1>
        <p>बिहार में आसानी से चार पहिया गाड़ी बुक करें।</p>
        <a className="ry-primary-link" href="#booking">गाड़ी बुक करें <Icon name="arrow" size={18}/></a>
        <small>सुरक्षित बुकिंग · आसान प्रक्रिया · सिर्फ चार पहिया गाड़ियाँ</small>
      </div>
      <div className="ry-hero-art" role="img" aria-label="बिहार की विरासत, नदी और चार पहिया SUV के साथ RideYou यात्रा">
        <img className="ry-car-photo" src={biharHero} alt="RideYou का बिहार सफर बैनर" />
        <div className="ry-art-caption"><b>आपकी यात्रा, हमारी जिम्मेदारी</b><span>बिहार में आसान चार पहिया बुकिंग</span></div>
      </div>
    </div>
    <div className="ry-role-grid wrap">
      <a className="ry-role-card" href="#booking"><span className="ry-role-symbol"><Icon name="search" size={25}/></span><b>ग्राहक</b><p>अपनी यात्रा के लिए गाड़ी खोजें</p><span className="ry-role-action">गाड़ी बुक करें <i><Icon name="arrow" size={15}/></i></span></a>
      <button className="ry-role-card" type="button" onClick={()=>onChooseRole('driver')}><span className="ry-role-symbol"><Icon name="car" size={25}/></span><b>ड्राइवर</b><p>अपनी assigned ride देखें और trip update करें</p><span className="ry-role-action">ड्राइवर लॉगिन <i><Icon name="arrow" size={15}/></i></span></button>
      <button className="ry-role-card" type="button" onClick={()=>onChooseRole('admin')}><span className="ry-role-symbol"><Icon name="shield" size={25}/></span><b>एडमिन</b><p>बुकिंग, गाड़ी और ड्राइवर प्रबंधन</p><span className="ry-role-action">एडमिन लॉगिन <i><Icon name="arrow" size={15}/></i></span></button>
    </div>
    <div className="ry-location-strip wrap"><span><Icon name="map" size={16}/> अपनी लोकेशन चुनें</span><span className="ry-location-separator"></span><span><Icon name="map" size={16}/> मैप पर लोकेशन देखें <small>Google Maps जोड़ने के बाद उपलब्ध</small></span></div>
  </section>;
}
