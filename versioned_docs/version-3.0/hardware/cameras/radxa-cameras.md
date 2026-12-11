# Cameras

Check the sensor, Radxa board, and camera connector together. Camera support requires a driver and matching board configuration in the Air image. Pick a supported format in QOpenHD after detection.

## Overview

As the Rock5 is a distinct platform and MIPI is not a plug-and-play system, we are awaiting official camera releases for compatibility. We are actively dedicating resources to introduce more camera options in the future.

Currently, the camera support is limited to:

<HardwareTable kind="camera" where={{id: ['radxa-imx219', 'radxa-imx415', 'arducam-imx462-b0333', 'arducam-imx708-b0310']}} columns={['name', 'sensor', 'interface', 'status']} />


> **Note:** For the IMX219, the Arducam IMX462 B0333 and the Arducam IMX708 B0310 there currently appears to be no compatible adapter or camera available for the Rock5.

We are working towards expanding the selection of supported cameras and adapters, and we appreciate your patience as we continue to develop and improve camera compatibility
