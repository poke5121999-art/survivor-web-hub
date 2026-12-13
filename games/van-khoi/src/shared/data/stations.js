// NPC station names (ACCEPT-M6 §3.5): one name per station, used by the plan (railgen.js: the map labels, the timetable,
// the Trưởng Ga, the station's name boards) and by every text that names a station (chapter 3, the story toasts). A site
// with a second station (the capital line leaving the town, or the village when that route does not fit) names it by the
// side of the site it stands on, so "Ga Làng Gió" and "Ga Làng Gió Nam" read as two platforms of one place.
export const STATION = { village: 'Ga Làng Gió', town0: 'Ga Đá Son', city: 'Ga Kinh Thành' };
// compass word of an offset (x east, z south)
export const compass = (dx, dz) => (Math.abs(dx) >= Math.abs(dz) ? (dx >= 0 ? 'Đông' : 'Tây') : dz >= 0 ? 'Nam' : 'Bắc');
export const secondStation = (base, dx, dz) => `${base} ${compass(dx, dz)}`;
// "Trưởng Ga Làng Gió" for "Ga Làng Gió"
export const masterName = station => 'Trưởng Ga ' + station.replace(/^Ga /, '');
