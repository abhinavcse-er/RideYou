import Icon from './Icon.jsx';
import { money } from '../utils/format.js';

export default function VehicleCard({ vehicle, selected, onSelect }) {
  const select = () => onSelect(vehicle.id);
  return <article
    className={'vehicle-card '+(selected?'vehicle-selected':'')}
    role="button"
    tabIndex={0}
    aria-pressed={selected}
    onClick={select}
    onKeyDown={event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        select();
      }
    }}
  >
    {vehicle.photo_url ? <img src={vehicle.photo_url} alt={vehicle.vehicle_name} loading="lazy"/> : <div className="vehicle-placeholder">RideYou</div>}
    <div className="vehicle-card-body">
      <div className="vehicle-card-top"><span className="vehicle-tag">VERIFIED VEHICLE</span><span className="vehicle-seats">{vehicle.seats} seater</span></div>
      <h3>{vehicle.vehicle_name}</h3>
      <strong>{money(vehicle.base_fare)}</strong>
      <button className="mini primary" type="button" aria-pressed={selected} onClick={event=>{event.stopPropagation();select();}}>{selected?<>Selected <Icon name="check" size={15}/></>:'Is gaadi ko chunein'}</button>
    </div>
  </article>;
}
