/* Study brew route hook.
   planRoute is the only function the map asks for an order.
   Today it keeps the order cafés were saved in. A later optimizer
   can replace the body and return a new array of the same objects.
   Keep cafés that have no lat/lng in the array; the map draws a line
   only through the ones that have coordinates, in this order. */

function planRoute(cafes) {
  return cafes.slice();
}
