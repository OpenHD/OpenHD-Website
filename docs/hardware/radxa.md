# Radxa

The Radxa Single Board Computers (SBCs) are highly capable devices that offer significantly higher performance compared to the Raspberry Pi. Due to their impressive capabilities, we have incorporated support for Radxa SBCs in our 2.4-Evo releases and newer.

However, it's important to note that the software development for Radxa SBCs is currently in its early stages. We recommend using them primarily on the ground where hardware decoding support is only partially functional. Despite this limitation, the performance is still superior to that of the Raspberry Pi.

Camera support on Radxa is limited. There is an initial pipeline for the Radxa IMX415, but it may not meet the requirements of OpenHD. We are working with Arducam on better camera options; see [Radxa cameras](cameras/radxa-cameras.md) for the current state.

An HDMI input pipeline is in progress; only the ROCK 5B has HDMI input.

## Supported Radxa boards

The following Radxa SBC models are currently supported:

<HardwareTable kind="board" where={{maker: 'radxa', status: ['recommended', 'supported']}} columns={['name', 'soc', 'roles', 'status']} />

The following Radxa SBC models are currently being worked on:

<HardwareTable kind="board" where={{maker: 'radxa', status: 'experimental'}} columns={['name', 'soc', 'status']} />

The Core3566 is not technically a Radxa board, but it runs the Radxa software. It is also not the best working board, so it may take a long time until it is fully supported.

## Radxa Zero3W pins
Even 7 keys mapped to GPIO pins, only Right/Left/Up/Down needed for joystick navigation.
| Function     | Pin#  | Pin#  | Function     |
| ---:         | :---: | :---: | :---         |
|              | 1     | 2     |              |
|              | 3     | 4     | 5V INPUT     |
|              | 5     | 6     | GNS          |
|              | 7     | 8     |              |
|              | 9     | 10    |              |
|              | 11    | 12    |              |
|              | 13    | 14    |              |
|              | 15    | 16    |              |
|              | 17    | 18    |              |
|              | 19    | 20    |              |
|              | 21    | 22    | Del key      |
|Backspace key | 23    | 24    |              |
|              | 25    | 26    |              |
|              | 27    | 28    |              |
|              | 29    | 30    |              |
|              | 31    | 32    |              |
|              | 33    | 34    |              |
|    Right key | 35    | 36    | Enter key    |
|     Left key | 37    | 38    | Down key     |
|              | 39    | 40    | Up key       |