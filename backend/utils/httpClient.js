/**
 * HTTP 客户端 - 转发请求到 AI 服务
 */
const http = require('http');
const https = require('https');
const { URL } = require('url');
const { createLogger } = require('./logger');

const logger = createLogger('HTTP_CLIENT');

const DEFAULT_TIMEOUT = 15000;
const AI_HOST = '192.168.43.37';

function request(method, host, port, path, data = null, contentType = 'application/json') {
  return new Promise((resolve, reject) => {
    const isMultipart = contentType.includes('multipart');
    let bodyBuffer = null;

    const options = {
      hostname: host,
      port,
      path,
      method,
      timeout: DEFAULT_TIMEOUT,
      headers: {
        'Content-Type': contentType
      }
    };

    if (data && !isMultipart) {
      bodyBuffer = Buffer.from(JSON.stringify(data), 'utf-8');
      options.headers['Content-Length'] = bodyBuffer.length;
    } else if (data && isMultipart) {
      bodyBuffer = data;
      options.headers['Content-Length'] = Buffer.byteLength(bodyBuffer);
    }

    const req = http.request(options, (res) => {
      let responseData = '';

      res.on('data', (chunk) => {
        responseData += chunk.toString();
      });

      res.on('end', () => {
        try {
          const parsed = JSON.parse(responseData);
          resolve({ statusCode: res.statusCode, data: parsed });
        } catch (e) {
          resolve({ statusCode: res.statusCode, data: responseData });
        }
      });
    });

    req.on('error', (err) => {
      logger.error('HTTP request failed', { host, port, path, error: err.message });
      reject(err);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`Request timeout after ${DEFAULT_TIMEOUT}ms`));
    });

    if (bodyBuffer) {
      req.write(bodyBuffer);
    }
    req.end();
  });
}

function post(port, path, data, contentType = 'application/json') {
  return request('POST', AI_HOST, port, path, data, contentType);
}

module.exports = {
  request,
  post,
  AI_HOST
};