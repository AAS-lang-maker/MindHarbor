/**
 * 请求压缩中间件
 * gzip/br压缩减少网络传输
 */

const zlib = require('zlib');
const { createLogger } = require('../utils/logger');

const logger = createLogger('COMPRESS');

const THRESHOLD = 1024;

const compressionOptions = {
  level: 6,
  threshold: THRESHOLD
};

function shouldCompress(req, res) {
  const contentType = res.getHeader('Content-Type');
  if (!contentType) return false;

  const compressibleTypes = [
    'application/json',
    'text/plain',
    'text/html',
    'text/css',
    'text/javascript',
    'application/javascript',
    'application/xml'
  ];

  return compressibleTypes.some(type => contentType.includes(type));
}

function compressResponse(req, res, next) {
  const originalJson = res.json;

  res.json = function(data) {
    const acceptEncoding = req.headers['accept-encoding'] || '';

    if (!acceptEncoding.includes('gzip') && !acceptEncoding.includes('deflate')) {
      return originalJson.call(this, data);
    }

    const jsonString = JSON.stringify(data);

    if (jsonString.length < THRESHOLD) {
      return originalJson.call(this, data);
    }

    if (acceptEncoding.includes('gzip')) {
      zlib.gzip(jsonString, { level: compressionOptions.level }, (err, buffer) => {
        if (err) {
          return originalJson.call(this, data);
        }

        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Content-Length', buffer.length);
        res.removeHeader('Content-Length');

        res.end(buffer);
      });
    } else if (acceptEncoding.includes('deflate')) {
      zlib.deflate(jsonString, { level: compressionOptions.level }, (err, buffer) => {
        if (err) {
          return originalJson.call(this, data);
        }

        res.setHeader('Content-Encoding', 'deflate');
        res.setHeader('Content-Length', buffer.length);
        res.removeHeader('Content-Length');

        res.end(buffer);
      });
    } else {
      return originalJson.call(this, data);
    }
  };

  next();
}

module.exports = {
  compressResponse,
  shouldCompress,
  compressionOptions
};
