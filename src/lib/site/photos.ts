// Tệp do scripts/optimize-photos.ts tạo. Không sửa tay: chạy lại công cụ khi đổi ảnh.
export type PhotoName = "driver-hero" | "driver-fleet" | "driver-road" | "driver-docs" | "driver-night" | "home-hero" | "home-about" | "cta";

export type PhotoInfo = { widths: number[]; width: number; height: number; blur: string };

export const PHOTOS: Record<PhotoName, PhotoInfo> = {
  "driver-hero": {
    "widths": [
      640,
      960,
      1280,
      1920,
      2400
    ],
    "width": 2400,
    "height": 1350,
    "blur": "data:image/webp;base64,UklGRrgAAABXRUJQVlA4IKwAAABwBACdASoYAA4APu1iqU2ppaOiMAgBMB2JaAC7AywTn4rL2bglS/0yX+9CgAD+Tk5CO0wNs+weHth3xJ1AlNV4AFeftngu5kLEIwfIXc/AE3anmqj28gLgl8qtaTthdvHGjwDFUWgqIh1wAMxbsX7iKJ4zgKuEflOuEn8BFD4Gw86zwLMKCMkdi7aEMlt86enASuUdM0T5mjXz9jsMHWfHr7KD4gRKPQcCOIAA"
  },
  "driver-fleet": {
    "widths": [
      400,
      640,
      960,
      1200
    ],
    "width": 1200,
    "height": 1500,
    "blur": "data:image/webp;base64,UklGRggBAABXRUJQVlA4IPwAAAAQBgCdASoYAB4APu1gq1AppKOisBgIATAdiWQAtQjRyf4tmg3zhSn4RGz+FXKgUw3OthTqblsHiIAA/vKdsubXe39VozxythTegfF8r4JuhVZQEXcIrjpjK3ZYVSu+V2bYfH5PY79hcc13sciQ02XufrP40nPrgus9I/ONcRrmXmBIZhTu14RdAvZiplLf98F/VR6/YF+sqir2RycHUI2NlzjywXj2922Mf959xfGlfuaC7hBwLHS4Dad3cdejjkV7eyfa0BZlRHdrTIm4k9nhi0/Pja48D5bCQo2+vjVwm7TGfB7uDdHqO0yli1CSa16f4DloztHcnxASgAA="
  },
  "driver-road": {
    "widths": [
      640,
      1280,
      1920
    ],
    "width": 1920,
    "height": 823,
    "blur": "data:image/webp;base64,UklGRowAAABXRUJQVlA4IIAAAAAwBACdASoYAAoAPu1iqU2ppaQiMAgBMB2JZACdMoAB/RdsTT06sCYJegAAzIkITaj/+q4mbM7gXKddzWkiMo+ZrpwpR75D+zg0e5zvehcONy3gK0Nk7AeWYhg9fP2dqum2dmIvX2JoLVM3O5VTsDJOrj69Nv6InIkBWsERVKAAAA=="
  },
  "driver-docs": {
    "widths": [
      400,
      640,
      960,
      1200
    ],
    "width": 1200,
    "height": 900,
    "blur": "data:image/webp;base64,UklGRroAAABXRUJQVlA4IK4AAADwBACdASoYABIAPu1qrVCppaQiqAqpMB2JYwCo9AxJmdTreFO4P/LdRs6ldEKitAAA/t2etlYbYLALs9S8HHJzXlX/PqFciVJAtNH3/f1i1U3nXhLNeTrWsbme8MMmB5vnqQWV2fLI9mN9mWdCcgh/0jPOGf/LUQkhM6EwsMUPdiQ/C1EzW7PhegeIenDODy4heMblSi5tbzAfzzwJ3se4IB/wTbMpACkyWBvwAAA="
  },
  "driver-night": {
    "widths": [
      640,
      1280,
      1920
    ],
    "width": 1920,
    "height": 1080,
    "blur": "data:image/webp;base64,UklGRr4AAABXRUJQVlA4ILIAAAAwBACdASoYAA4APu1iqU2ppaQiMAgBMB2JbACdMoADZtlWt2XsHU2fyQAA/t2QH/ZJy77wk0NgWpLv3K4L9GN2gyGVUe9wqdFfNaMrNZHJN9RHdZfOOcSPbThyRVB7fMSZ98u6yAfHkAJKsAvT7uTR/oqzgDSy1hJJuOyXeZVdl5DoVC0FEiRcK80C5KBIvpF67JrHMGqcVm9zSF9tfoGCkfg4A0iS/qcacPT7+PUAdUAA"
  },
  "home-hero": {
    "widths": [
      640,
      960,
      1280,
      1920,
      2400
    ],
    "width": 2400,
    "height": 1350,
    "blur": "data:image/webp;base64,UklGRpgAAABXRUJQVlA4IIwAAACQBACdASoYAA4APu1iqU2ppaOiMAgBMB2JagCdMoADTuMjMzlafEx39gQbfcgA957DZ3YuFp3GknZCU6DHgv28U+DLSn929PUdF+oVSUi7CxkM9fdtCsXWlODlwOeo0xpijL1gWT2/8xmFoMjNTLs2KDavnRTASiB37C+iPpYPoSMB4QAYectcnQAaAA=="
  },
  "home-about": {
    "widths": [
      400,
      640,
      960,
      1200
    ],
    "width": 1200,
    "height": 900,
    "blur": "data:image/webp;base64,UklGRsAAAABXRUJQVlA4ILQAAAAQBQCdASoYABIAPu1sq1EppiOiqAqpMB2JQBjegVAdrruZHd638+6C4G83/jbnOiwAAP7Nji/tWqHDfXfSf/BH/Kj45b1N18sI4N6nU7zn83TUXI2/d8BmoR8/wotM9qvvyLoFXp3EohBFCqKWxgM4m5KsBf7RN9iCvTNwLf3IiA+UzkOcT2Xv22kCMSt3EXZt+ims9IFL27iTv54WpZk7TB46tPKselYidI5W0B8wyuNAAAA="
  },
  "cta": {
    "widths": [
      640,
      1280,
      1920
    ],
    "width": 1920,
    "height": 823,
    "blur": "data:image/webp;base64,UklGRlgAAABXRUJQVlA4IEwAAADQAwCdASoYAAoAPu1iqU2ppaOiMAgBMB2JaQAAW4UBMc/TFdqkYAAA/vQlVDLcna1vikeN9S3HuCcFUEqvI2jAlJKns7A4njsqqwAA"
  }
};
