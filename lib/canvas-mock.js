// Mock module for canvas - used to bypass build errors
// This is needed because pdfjs-dist optionally requires canvas for Node.js
// but we don't need it for our use case

module.exports = {
  createCanvas: () => {
    throw new Error('Canvas is not available in this environment');
  },
  Canvas: class Canvas {
    constructor() {
      throw new Error('Canvas is not available in this environment');
    }
  },
  Image: class Image {
    constructor() {
      throw new Error('Canvas is not available in this environment');
    }
  },
  ImageData: class ImageData {
    constructor() {
      throw new Error('Canvas is not available in this environment');
    }
  },
};
