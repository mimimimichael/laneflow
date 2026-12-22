# item-sizing Specification

## Purpose

Defines how the size of every item is derived from data known up front, so the layout can be computed without measuring the DOM.

## Requirements

### Requirement: Ratio-based item size
Each item SHALL declare an aspect ratio (width divided by height). In vertical lanes the item's width SHALL equal the lane width and its height SHALL be derived from the ratio; in horizontal lanes the item's height SHALL equal the lane height and its width SHALL be derived from the ratio.

#### Scenario: Vertical lane, ratio only
- **GIVEN** vertical lanes that are 300px wide
- **WHEN** an item with aspect ratio 3/2 is laid out
- **THEN** the item is 300px wide and 200px tall

#### Scenario: Horizontal lane, ratio only
- **GIVEN** horizontal lanes that are 200px tall
- **WHEN** an item with aspect ratio 3/2 is laid out
- **THEN** the item is 200px tall and 300px wide

### Requirement: Extra size
An item MAY declare an `extra` size in pixels that is added along the lane's main axis after the ratio-derived part. The extra size SHALL NOT scale with the lane size. It covers non-scaling content such as a caption, price or button.

#### Scenario: Vertical product tile with caption
- **GIVEN** vertical lanes that are 300px wide
- **WHEN** an item with aspect ratio 1 and extra 72 is laid out
- **THEN** the item is 300px wide and 372px tall

#### Scenario: Lane width changes
- **GIVEN** the same item in lanes that grow from 300px to 400px wide
- **WHEN** the layout is recomputed
- **THEN** the item is 472px tall and the extra part is still 72px

#### Scenario: Horizontal lane with extra size
- **GIVEN** horizontal lanes that are 200px tall
- **WHEN** an item with aspect ratio 1 and extra 40 is laid out
- **THEN** the item is 200px tall and 240px wide

### Requirement: Invalid sizing input
An aspect ratio that is not a finite number greater than zero, or an extra size that is not a finite number of zero or more, SHALL NOT crash the layout or produce NaN or infinite positions. In development builds a warning naming the offending item SHALL be emitted.

#### Scenario: Zero, negative or non-numeric ratio
- **WHEN** an item has aspect ratio 0, -1, NaN or Infinity
- **THEN** the layout completes, all positions are finite, and a development warning identifies the item

#### Scenario: Negative extra size
- **WHEN** an item has extra -10
- **THEN** the layout completes with finite positions and a development warning identifies the item

### Requirement: Pixel-stable sizes
Item sizes and positions SHALL be computed so that rounding errors do not accumulate along a lane; gaps between neighboring items in a lane SHALL equal the configured gap within one device pixel.

#### Scenario: Long lane
- **WHEN** 10,000 items with fractional sizes are placed in one lane
- **THEN** every gap between neighbors equals the configured gap within one device pixel

### Requirement: Extras that follow the root font size
The function that returns an item's extra size SHALL receive the root font size in pixels. The runtime SHALL measure it and recompute the layout when it changes. Server rendering and the pure layout functions SHALL use 16 pixels unless told otherwise.

#### Scenario: Extra in rem
- **GIVEN** `getExtra` returns `1.5 * rem`
- **WHEN** the layout is computed with the default root font size
- **THEN** each item's extra is 24 pixels

#### Scenario: Root font size changes at runtime
- **WHEN** the user changes the root font size while a flow is shown
- **THEN** the flow recomputes its layout with the new size

### Requirement: Missing items
Entries of the items that are `null` or `undefined` SHALL be skipped: they SHALL take no slot, no space and no gap, SHALL NOT be passed to any callback, and SHALL NOT crash the layout. The index reported for every other item SHALL stay its position in the items array. In development builds a warning naming the first missing entry SHALL be emitted.

#### Scenario: Null between items
- **WHEN** the items contain `null` and `undefined` between products
- **THEN** the products are laid out exactly as without the missing entries, every callback and rect reports each product's index in the items array, and one development warning names the first missing entry

#### Scenario: Looping with missing entries
- **WHEN** a looping flow's items start and end with `null`
- **THEN** only the present items repeat, with their indices in the items array

#### Scenario: Server rendering with missing entries
- **WHEN** the first screen is rendered on the server from items that contain `null`
- **THEN** the cells hold the first present items, numbered by slot, with the indices of the items array

### Requirement: Crisp item edges
The runtime SHALL place the start and the end of every cell on the device pixel grid, as CSS layout does for boxes, so borders and images are not blurred by fractional positions. The layout, the server output and the sizes passed to the render callback SHALL keep their exact values. While drift moves the lanes, the position along the lanes MAY stay fractional.

#### Scenario: Fractional lane sizes
- **WHEN** items with fractional sizes are shown in lanes with fractional widths
- **THEN** every cell's edges lie on device pixels and neighbouring lanes are the configured gap apart within one device pixel

#### Scenario: Sizes reported to render
- **WHEN** an item's exact size is fractional
- **THEN** the render callback receives the exact size, not the snapped one

### Requirement: Duplicate keys
When a cell mounts whose key another item in reach already has, the flow SHALL emit one development warning with both indices. Loop repetitions SHALL NOT count as duplicates.

#### Scenario: Two items with one key
- **WHEN** two items close to each other have the same key
- **THEN** one development warning names the key and both indices

#### Scenario: Repetitions are not duplicates
- **WHEN** a short catalog loops, so an item is mounted more than once
- **THEN** no warning is emitted

### Requirement: Sizing and naming options changed later
Changing `rem` or `getLabel` on a running flow SHALL apply to the items that are already shown.

#### Scenario: Changed on a running flow
- **WHEN** `rem` and `getLabel` change
- **THEN** the visible items get their new sizes and names
