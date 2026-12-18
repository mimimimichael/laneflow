# Spec Delta

## ADDED Requirements

### Requirement: Native scrollbar while looping
While looping in the own scroller, the native scrollbar SHALL stay usable: the scrollable area SHALL be sized relative to the viewport, so dragging the thumb moves the content at a controllable pace, and the scroll position SHALL stay where the user left it unless it is near an edge of the scrollable area. The scroll position SHALL NOT be moved while a pointer is down on the flow. Moving the scroll position SHALL NOT move the content.

#### Scenario: Dragging the thumb
- **GIVEN** a looping flow in its own 600px tall scroller
- **WHEN** the user drags the scrollbar's thumb
- **THEN** the scrollable area is 50 viewports, so each pixel of the drag moves the content by tens of pixels, not thousands

#### Scenario: Letting go away from the edges
- **GIVEN** a looping flow in its own scroller
- **WHEN** the user stops scrolling 15 viewports from the middle of the scrollable area
- **THEN** the scroll position and the thumb stay there

#### Scenario: Holding the thumb at an edge
- **GIVEN** a looping flow in its own scroller
- **WHEN** the user holds the thumb at the end of the track, then releases it
- **THEN** the scroll position stays at the edge while the pointer is down, and after the release it moves back to the middle while the content stays in place
