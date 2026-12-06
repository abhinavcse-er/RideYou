import { Router } from 'express';
import { supabase } from '../../config/supabase.js';

const router = Router();

// Public inventory is limited to explicitly classified, active four-wheelers.
router.get('/', async (_req, res, next) => {
  try {
    if (!supabase) return res.status(503).json({ error: 'Vehicle catalogue is not configured.' });
    const { data, error } = await supabase.from('vehicles')
      .select('id, vehicle_name, vehicle_class, seats, photo_path, photo_path_2, base_fare')
      .eq('status', 'active').is('owner_id', null).not('vehicle_class','is',null)
      .order('created_at', { ascending: false }).limit(100);
    if (error) throw error;
    const vehicles=(data||[]).map(vehicle=>({...vehicle,photo_url:vehicle.photo_path?supabase.storage.from('vehicle-photos').getPublicUrl(vehicle.photo_path).data.publicUrl:null,photo_url_2:vehicle.photo_path_2?supabase.storage.from('vehicle-photos').getPublicUrl(vehicle.photo_path_2).data.publicUrl:null}));
    return res.json({ ok: true, vehicles });
  } catch (error) { return next(error); }
});
export default router;
