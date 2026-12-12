// What a right click does (pure so a test can read it). `sneak` is the "sneak" action (Shift by default, rebindable):
// holding it places the held block against a machine instead of using the machine (acceptance M4 #5).
//   'use'     send the click to the server as a use of the block under the crosshair
//   'use-air' send a use without a target (eat, throw, bow...)
//   'place'   place the held block against the face
//   'none'    nothing
export function routeUse({ survival, hasHit, interact, sneak, held, clutch = false }) {
  const item = held >= 1000, empty = !held;
  if (survival) {
    if (hasHit && ((interact && !sneak) || item)) return 'use';
    if (!hasHit || item || empty) return 'use-air';
    return 'place';
  }
  if (!hasHit) return 'none';
  if (interact && !sneak && (empty || item || clutch)) return 'use';
  if (empty || item) return 'none';
  return 'place';
}
// true when the click was used on a machine although the player holds a placeable block: time for the Shift hint
export const shouldHintSneak = ({ route, interact, held }) => route === 'use' && interact && held > 0 && held < 1000;
export const SNEAK_HINT = 'Muốn đặt khối cạnh máy: giữ Shift rồi bấm chuột phải';
