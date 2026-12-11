# Raspberry Pi

## Air unit

Raspberry Pi boards for the Air unit, from best to worst:

<HardwareTable kind="board" where={{maker: 'raspberry-pi', role: 'air'}} sort="ranking.air" columns={['name', 'status']} />

- **Compute Modules as Air:** dual cameras need a `dt-blob.bin` for your carrier board; ask for help in Telegram. Different carrier boards need different `dt-blob.bin` files. Place it in the root of the SD card if it differs from the OCHIN board file.
- **Raspberry Pi Zero 2 W** is the most widely used and most cost-effective Air board.

## Ground station

Raspberry Pi boards for the Ground station, from best to worst:

<HardwareTable kind="board" where={{maker: 'raspberry-pi', role: 'ground'}} sort="ranking.ground" columns={['name', 'status']} />

- **Compute Modules as Ground:** the carrier board needs HDMI and (multiple) USB ports.

Earlier Raspberry Pi models might work, but can't be officially supported anymore. See [discontinued hardware](discontinued.md).
