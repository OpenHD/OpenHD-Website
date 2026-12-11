# Cameras

Choose a camera that the image for your Air board supports. Start with one camera at a conservative resolution and frame rate. In QOpenHD, confirm Air is connected before troubleshooting the video stream.

OpenHD supports and recommends the following cameras on the Raspberry Pi:

### Raspberry Pi CSI cameras

<HardwareTable kind="camera" where={{interface: 'csi', boards: 'raspberry-pi-4b'}} columns={['maker', 'model', 'field_of_use', 'price', 'driver', 'status']} />

The Raspberry Pi cameras (V1, V2 and HQ) mainly use raspivid, which is legacy and discontinued. They aren't really recommended for FPV: V1 and V2 do not give a good image outdoors, and the HQ camera is much bigger and more expensive than smaller versions of it. The V1 sensor is no longer produced and the V2 sensor is about to follow.

### Thermal/USB Cameras

<HardwareTable kind="camera" where={{type: 'thermal'}} columns={['name', 'lens', 'sensor', 'resolution', 'fps', 'status']} />

[more information](cameras/special-camera.md)

### HDMI CSI Adapter

<HardwareTable kind="camera" where={{interface: 'hdmi'}} columns={['name', 'csi_lanes', 'resolution', 'fps', 'status']} />

More information about CSI-HDMI can be found [here](cameras/hdmi-cameras-rpi.md).

### USB Cameras

[Read here](cameras/usb-camera.md)

### IP Cameras

[Read here](cameras/ip-cameras.md)

### Get your camera supported !

Cameras not listed here may potentionally work, but aren't tested and configured.

We only integrate Cameras which are tested and fitting to the purpose of openhd. If you want to get new cameras supported ask your camera vender to support OpenHD development with their hardware, but contact us first at developer@openhdfpv.org

:::danger
While many cameras can potentially work, latency is the biggest issue. Please read the Camera pages to fully understand all variables.
:::

:::danger
When using multiple Cameras you need to choose one Camera-Subsystem, so you can not use libcamera and raspicam at the same time. This means f.e. you can not use an Veye-Camera and an Arducam camera at the same time.
:::

:::danger
When using multiple Cameras the second camera is using Software decoding and encoding, it is not recommended to use a high quality camera. It is generally made for a thermal camera or something with lower resolutions.
:::

:::danger
With the upcoming of many new camera's there is one thing we need to mention. OpenHD is not supporting ANY autofocus cameras, since they are basically not usable on equipment with vibrations (like drones), this also includes the Raspberry V3-lineup
:::

We also want to thank our cooperation partners for providing the Team with Prototypes and want to specifically thank [Arducam](https://www.arducam.com/openhd/) for helping us in developing cameras specifically to our need.

:::info
#### Supported

Can be enabled and used easily (No custom scripting), in case things don't work you can ask us for help.
:::

:::info
#### Recommended

Among the available options, we highly recommend the three top picks (SkyMaster HDR, SkyVision Pro and IMX477M) as they offer unparalleled versatility and optimization for OpenHD. These cameras stand out for their exceptional image quality, low latency, extensive feature set, and suitability for professional applications. If you are currently without a preferred camera choice, these top recommendations are guaranteed to provide unique benefits and fulfill your requirements.
:::
