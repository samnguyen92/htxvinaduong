// Tệp do scripts/optimize-photos.ts tạo. Không sửa tay: chạy lại công cụ khi đổi ảnh.
export type PhotoName = "driver-hero" | "driver-fleet" | "driver-road" | "driver-docs" | "driver-night" | "home-hero" | "home-about" | "cta" | "services-hero" | "svc-cho-doanh-nghiep-thue-xe" | "svc-chung-chi-tap-huan" | "svc-dang-ky-bao-hiem" | "svc-dang-ky-grab" | "svc-gia-nhap-hop-tac-xa" | "svc-ho-tro-vay-von-mua-xe" | "svc-lam-phu-hieu" | "svc-thue-xe-cho-tai-xe" | "about-hero" | "about-who" | "contact-hero" | "products-hero" | "partners-hero" | "news-hero";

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
  },
  "services-hero": {
    "widths": [
      640,
      1280,
      1920
    ],
    "width": 1920,
    "height": 823,
    "blur": "data:image/webp;base64,UklGRnoAAABXRUJQVlA4IG4AAADwAwCdASoYAAoAPu1iqk2ppaQiMAgBMB2JZwDCgCHM49BFEXNgma2AAP7ymzcdEUVAGBlhM2j3ygVGJZqMy+8/m7kjne2AxqnebrVSUp2Ln6GSw/+WSk8vzadQbsTWU0eiHmS1WO9JfaJS0KAAAA=="
  },
  "svc-cho-doanh-nghiep-thue-xe": {
    "widths": [
      400,
      640,
      960,
      1280,
      1920
    ],
    "width": 1920,
    "height": 1080,
    "blur": "data:image/webp;base64,UklGRqwAAABXRUJQVlA4IKAAAABQBACdASoYAA4APu1iqU2ppaQiMAgBMB2JYwCdAYuQuhoiGPP4ZtW0KgQAAP6arsR8JMmUeugnfSA6MldiQYjE4KexVHDD9SCzcRuq8INiJzklsZMxbiaBGtEkOhMtQeHADJ+fNOFriHuNYdDaghWEx6lwN6isEIEtivIHK1bGev5+isyDuiO7K9pOn8krF8RabkCkL+xvD9YjUgnEoCAA"
  },
  "svc-chung-chi-tap-huan": {
    "widths": [
      400,
      640,
      960,
      1280,
      1920
    ],
    "width": 1920,
    "height": 1080,
    "blur": "data:image/webp;base64,UklGRqQAAABXRUJQVlA4IJgAAABwBACdASoYAA4APu1iqU2ppaOiMAgBMB2JZQCuLf/l2AKcqdO/5wxubMLCAAD9JO6yN+QUitrX1fulh1HoWwar/KKmN11k1rDz/M/f8VZBLgcX3fVMRS0j9yI+1DbdBWQR29VLMCotUz2XC+uSYHsB0+IFUzHBrda9NViFrn5OcJxgBB7vxEyOwU3xieVwiWbm1V+RaHbgAA=="
  },
  "svc-dang-ky-bao-hiem": {
    "widths": [
      400,
      640,
      960,
      1280,
      1920
    ],
    "width": 1920,
    "height": 1080,
    "blur": "data:image/webp;base64,UklGRrQAAABXRUJQVlA4IKgAAACwBACdASoYAA4APu1iqU2ppaOiMAgBMB2JbACdLwAVi81OZ4T02YNPHxw/kbugAP7o7ogHiiDRZ1IMX2r2bD/oK75uJgwk0rTa8stXdsCQCBqKpBBAe+IgdGTYGKsOWUzmfK9oxNzMXewFoc4qj/6bfTGVmoyFM4icRovKct5o2EwUKg5Jxs2fLSR3UGpyDesOQlKe5iv2nvQV42fh0XNFG49DD/xAAAA="
  },
  "svc-dang-ky-grab": {
    "widths": [
      400,
      640,
      960,
      1280,
      1920
    ],
    "width": 1920,
    "height": 1080,
    "blur": "data:image/webp;base64,UklGRqoAAABXRUJQVlA4IJ4AAABwBACdASoYAA4APu1iqU2ppaOiMAgBMB2JQBYdsYJbbQc3kZ4KPRwcHebDmAD+i9oZudgmz45NYTmGIimFfNH2m2HtErxSVkpqwr0uvaRP8IKjtoPwhxo9xhrh0CSRfmDQg4Ne11taSkhBw+GuMGnHG35MyErDjgN2Pa0voNRXDnGOl+BLY1N9KD6F++WawxfPFQpfCIxK+EhqV6gAAA=="
  },
  "svc-gia-nhap-hop-tac-xa": {
    "widths": [
      400,
      640,
      960,
      1280,
      1920
    ],
    "width": 1920,
    "height": 1080,
    "blur": "data:image/webp;base64,UklGRoAAAABXRUJQVlA4IHQAAAAQBACdASoYAA4APu1iqU2ppaOiMAgBMB2JaQAAXvc5VKe1KLPO2y9uAAD+pnkC5ul35KkJqDEVOoPg64ypMpmxXfGfBYWAAM9gl+ChdY/+bHAXpWr22f7Q3deDdMpAc1RhdNzW2lVcebMffEx/IvKj6gAAAA=="
  },
  "svc-ho-tro-vay-von-mua-xe": {
    "widths": [
      400,
      640,
      960,
      1280,
      1920
    ],
    "width": 1920,
    "height": 1080,
    "blur": "data:image/webp;base64,UklGRm4AAABXRUJQVlA4IGIAAACwAwCdASoYAA4APu1iqU2ppaOiMAgBMB2JYwC2yBT6TDvqMHLCoAD3CCangUf5ct+oXOCgAN81pU2sJ9Kqjwcm0gZ76sQrTyVHkqRN7TtTLsGTXpmjSL8/reUR/JsKY0AAAA=="
  },
  "svc-lam-phu-hieu": {
    "widths": [
      400,
      640,
      960,
      1280,
      1920
    ],
    "width": 1920,
    "height": 1080,
    "blur": "data:image/webp;base64,UklGRoYAAABXRUJQVlA4IHoAAAAQBACdASoYAA4APu1iqU2ppaOiMAgBMB2JZQAAUpwdOTXMs1AlcjGkAAD+8RGma/JWW6gB29vCWgfkbT+NC22gM++rln7q1QyM70VUA4rli7S5e6Uj4JPQ6rmtQFciufPAz8i0dFel2GAdxwtTpZ9i1ALj6mKFYYAAAA=="
  },
  "svc-thue-xe-cho-tai-xe": {
    "widths": [
      400,
      640,
      960,
      1280,
      1920
    ],
    "width": 1920,
    "height": 1080,
    "blur": "data:image/webp;base64,UklGRpwAAABXRUJQVlA4IJAAAAAwBACdASoYAA4APu1iqU2ppaOiMAgBMB2JZwDCgYww4GmOCxyRdMb42SgA/uGnkCSfucC2CGSdi5rmIqJWxTyNB/fFVdCHYsVRyLafymamMQXHrbICuIT2Sm3Df34lnfsPWpAgWs0VP6AbITN9v/5m/qdNHNKhMlMgvQMKvzyH6NTrmrcM9swBllrUZrGRAAA="
  },
  "about-hero": {
    "widths": [
      640,
      1280,
      1920
    ],
    "width": 1920,
    "height": 823,
    "blur": "data:image/webp;base64,UklGRpQAAABXRUJQVlA4IIgAAAAwBACdASoYAAoAPu1iqk2ppaQiMAgBMB2JQBOgBDoLgEedCRXmIUqddAAA/sX9LEJ6VrcXsi9eht4U1y45COXC8mcNvaXDNt1Mlq2qVE7C7E+rrNowB3RHiHd9z+XopKN0X0diWiVhLS7FXdxT77dG8b4nVMS38hPYiaErWYEZxCYTlAhEAHgA"
  },
  "about-who": {
    "widths": [
      400,
      640,
      960,
      1200
    ],
    "width": 1200,
    "height": 900,
    "blur": "data:image/webp;base64,UklGRoIAAABXRUJQVlA4IHYAAACQBACdASoYABIAPuVgpk2pJaOiMAwBIByJZwDKtCIa8CuXeX/RHioKx0YulaAAy0M2UZh0ajnf6OmBRKihxLhTvCBe8A3mxvPtRJvVeyiJIPlnJuz4ff9zJ1ImIJQQMD5ESHQV7+wGCQ+Sx0qKKMBylX8oAAAA"
  },
  "contact-hero": {
    "widths": [
      640,
      1280,
      1920
    ],
    "width": 1920,
    "height": 823,
    "blur": "data:image/webp;base64,UklGRoYAAABXRUJQVlA4IHoAAADwAwCdASoYAAoAPu1iqU2ppaOiMAgBMB2JQBOgBEP0V0TreNEfpOAAAP6RbO3U48FmNW/RX0Lri9Hu7SVXNn5IkBrca20n/IOe+T+BxaBNrTXhYd9h45XuH3LkZvBe/aATlHCgNkKcaU/Gt/DM2SqohEHtbGqc6Q7gAA=="
  },
  "products-hero": {
    "widths": [
      640,
      1280,
      1920
    ],
    "width": 1920,
    "height": 823,
    "blur": "data:image/webp;base64,UklGRpwAAABXRUJQVlA4IJAAAAAQBACdASoYAAoAPu1iqU2ppaOiMAgBMB2JQAAKmDTs9t0x6gBLHG9wAAD+lD4HnvVdcWu0Ue64DaN/yjMcFlTXeTdGkiU1na//bRGSInR0dRtbPPrqRBwqOfu9pgK/bA+BjysvabBir9exsz7Zzbw4FnxlMEE1aUY/CBkO1xAHIpudUP6Kx9ffLq1CoKAAAAA="
  },
  "partners-hero": {
    "widths": [
      640,
      1280,
      1920
    ],
    "width": 1920,
    "height": 823,
    "blur": "data:image/webp;base64,UklGRoYAAABXRUJQVlA4IHoAAAAQBACdASoYAAoAPu1iqU2ppaOiMAgBMB2JZwDDNBjpmLJfJAlnuvWwQADh/Xx1yLDd+wcpdKQkXTANMKxxEqtauylH+6LJZ2H0AHIrAwmH2FH+uHKl9WM6uE2GSjc1EfW3zhesDaOXbQ/TjHYTdLK0DgxIfT4wxgAAAA=="
  },
  "news-hero": {
    "widths": [
      640,
      1280,
      1920
    ],
    "width": 1920,
    "height": 823,
    "blur": "data:image/webp;base64,UklGRpgAAABXRUJQVlA4IIwAAAAwBACdASoYAAoAPu1iqU2ppaOiMAgBMB2JYwCdACL3UfWlDp/wO+6TTQAA+SuxP4zlo7XgPVnLnYgqHTs5wHdzsruuzDPCeR0zf6UfjOaj5oxekga1h70ViSPrLNuIj8RKLtETsB/7SdK9X8CociOvTkXdQfauCIDtFXBmhJoG37SN6OSExEARIbmgAA=="
  }
};
