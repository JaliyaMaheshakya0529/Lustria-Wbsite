import config from './playwright.config.js'
const url = 'http://127.0.0.1:4196'
export default { ...config, use: { ...config.use, baseURL: url, channel: 'msedge' }, webServer: { ...config.webServer, url, command: config.webServer.command.replace('4178', '4196') } }
