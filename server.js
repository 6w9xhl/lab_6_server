const restify = require('restify');
const path = require('node:path');
const { mkdir, appendFile } = require('node:fs/promises');
const { randomUUID } = require('node:crypto');

// створення сервера
const server = restify.createServer({
    name: 'lab6-server'
});

const HOST = '0.0.0.0';
const PORT = 3000;

// шляхи до каталогів
const publicDir = path.join(__dirname, 'public');
const dataDir = path.join(__dirname, 'data');
const feedbackFile = path.join(dataDir, 'feedback.jsonl');

// обробка JSON-запитів
server.use(restify.plugins.bodyParser({
    mapParams: false,
    maxBodySize: 16384
}));

// перевірка отриманих даних
function validate(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
        return 'Некоректний формат даних';
    }

    const limits = {
        name: 100,
        email: 254,
        subject: 150,
        message: 2000
    };

    // перевірка типу, порожніх полів та довжини
    for (const [field, limit] of Object.entries(limits)) {
        if (typeof data[field] !== 'string' ||
            !data[field].trim()) {
            return `Заповніть поле ${field}`;
        }

        if (data[field].trim().length > limit) {
            return `Перевищено довжину поля ${field}`;
        }
    }

    // перевірка формату електронної пошти
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(data.email.trim())) {
        return 'Некоректна електронна пошта';
    }

    // перевірка додаткового поля варіанта 14
    const allowedTopics = ['cooperation', 'job', 'other'];

    if (!allowedTopics.includes(data.topic)) {
        return 'Оберіть допустиму тему звернення';
    }

    return null;
}

// збереження звернення у локальному файлі
async function saveFeedback(record) {
    await mkdir(dataDir, { recursive: true });

    await appendFile(
        feedbackFile,
        JSON.stringify(record) + '\n',
        'utf8'
    );
}

// обробка POST-запиту від форми
server.post('/api/contact', function (req, res, next) {
    const contentType = req.headers['content-type'] || '';

    if (contentType.split(';')[0].trim().toLowerCase()
        !== 'application/json') {
        res.send(400, {
            ok: false,
            error: 'Очікується формат JSON'
        });
        return next();
    }

    const data = req.body;
    const error = validate(data);

    // відповідь при некоректних даних
    if (error) {
        res.send(400, {
            ok: false,
            error: error
        });
        return next();
    }

    // формування запису на сервері
    const record = {
        id: randomUUID(),
        createdAt: new Date().toISOString(),
        name: data.name.trim(),
        email: data.email.trim(),
        subject: data.subject.trim(),
        message: data.message.trim(),
        topic: data.topic
    };

    saveFeedback(record)
        .then(() => {
            // успішне збереження
            res.send(201, {
                ok: true,
                message: 'Звернення успішно збережено!',
                id: record.id
            });
            return next();
        })
        .catch((error) => {
            // обробка серверної помилки
            console.error('Помилка запису:', error);

            res.send(500, {
                ok: false,
                error: 'Помилка сервера'
            });
            return next();
        });
});

// роздача статичних файлів
server.get('/*', restify.plugins.serveStaticFiles(publicDir));

// запуск сервера
server.listen(PORT, HOST, function () {
    console.log('Сервер запущено');
    console.log('http://localhost:3000');
});