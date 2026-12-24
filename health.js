export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      message: 'Method not allowed'
    });
  }

  return res.status(200).json({
    success: true,
    app: 'RAFIQI BANK',
    server: 'online',
    database: 'not_checked',
    mode: 'safe-read-only'
  });
}
