const mysql = require('mysql2');
const { databaseOptions } = require('./database');

const pool = mysql.createPool({
    ...databaseOptions(),
    // maxIdle < connectionLimit tạo timer định kỳ. Chỉ bật cho function Vercel.
    ...(process.env.VERCEL && {
        waitForConnections: true,
        connectionLimit: 5,
        maxIdle: 2,
        idleTimeout: 60000,
    }),
});

module.exports = pool.promise();
