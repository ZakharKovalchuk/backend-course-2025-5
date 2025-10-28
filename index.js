// index.js
const http = require("http");
const fs = require("fs/promises");
const path = require("path");
const { program } = require("commander");
const superagent = require("superagent");

// -----------------------------
// 1. Аргументи командного рядка
// -----------------------------
program
  .requiredOption("-h, --host <host>", "Адреса сервера")
  .requiredOption("-p, --port <port>", "Порт сервера")
  .requiredOption("-c, --cache <dir>", "Шлях до директорії кешу");

program.parse(process.argv);
const options = program.opts();

// Створення кешу, якщо не існує
fs.mkdir(options.cache, { recursive: true })
  .then(() => console.log(`Cache directory ready: ${options.cache}`))
  .catch(err => console.error(err));

// -----------------------------
// 2. Допоміжна функція для шляху файлу
// -----------------------------
const getFilePath = (code) => path.join(options.cache, `${code}.jpg`);

// -----------------------------
// 3. Створення HTTP-сервера
// -----------------------------
const server = http.createServer(async (req, res) => {
  const code = req.url.slice(1); // Наприклад, "/200" → "200"
  const filePath = getFilePath(code);

  try {
    if (req.method === "GET") {
      // -----------------------------
      // GET: читаємо з кешу або http.cat
      // -----------------------------
      try {
        const data = await fs.readFile(filePath);
        res.writeHead(200, { "Content-Type": "image/jpeg" });
        res.end(data);
      } catch {
        // Якщо нема в кеші → отримуємо з http.cat
        try {
          const response = await superagent.get(`https://http.cat/${code}`).buffer(true);
          await fs.writeFile(filePath, response.body);
          res.writeHead(200, { "Content-Type": "image/jpeg" });
          res.end(response.body);
        } catch {
          res.writeHead(404);
          res.end("Not Found");
        }
      }
    } 
    else if (req.method === "PUT") {
      // -----------------------------
      // PUT: запис або заміна картинки в кеш
      // -----------------------------
      const chunks = [];
      req.on("data", (chunk) => chunks.push(chunk));
      req.on("end", async () => {
        await fs.writeFile(filePath, Buffer.concat(chunks));
        res.writeHead(201);
        res.end();
      });
    } 
    else if (req.method === "DELETE") {
      // -----------------------------
      // DELETE: видалення картинки з кешу
      // -----------------------------
      try {
        await fs.unlink(filePath);
        res.writeHead(200);
        res.end();
      } catch {
        res.writeHead(404);
        res.end("Not Found");
      }
    } 
    else {
      // -----------------------------
      // Інші методи
      // -----------------------------
      res.writeHead(405);
      res.end("Method Not Allowed");
    }
  } catch (err) {
    res.writeHead(500);
    res.end("Internal Server Error");
    console.error(err);
  }
});

// -----------------------------
// 4. Запуск сервера
// -----------------------------
server.listen(options.port, options.host, () => {
  console.log(`Server running at http://${options.host}:${options.port}/`);
});

