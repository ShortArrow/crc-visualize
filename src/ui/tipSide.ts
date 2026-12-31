/**
 * Where a field's tooltip of height tipHeight goes, given the room from the window's top to the field and from the field to the
 * window's bottom: above when it fits there, otherwise below. room is the most it may take on that side.
 */
export function tipPlace(roomAbove: number, roomBelow: number, tipHeight: number): { side: "above" | "below"; room: number } {
  return roomAbove >= tipHeight ? { side: "above", room: roomAbove } : { side: "below", room: roomBelow };
}
