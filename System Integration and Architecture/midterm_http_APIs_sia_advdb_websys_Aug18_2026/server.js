require("dotenv").config();
const he = require("he");

const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = process.env.PORT || 3000;
const API_URL = process.env.API_URL;

const publicFolder = path.join(__dirname, "public");

// Decode Open Trivia DB's URL-encoded and HTML-encoded text
function decodeText(text) {
    try {
        text = decodeURIComponent(text);
    } catch {
        // Keep the original text if it is not URL encoded
    }

    return he.decode(text);
}

// Get questions from Open Trivia DB
async function getQuizQuestions(amount, category, difficulty) {
    const apiURL = new URL(API_URL);

    apiURL.searchParams.set("amount", amount);
    apiURL.searchParams.set("type", "multiple");

    if (category) {
        apiURL.searchParams.set("category", category);
    }

    if (difficulty) {
        apiURL.searchParams.set("difficulty", difficulty);
    }

    const response = await fetch(apiURL);

    if (!response.ok) {
        throw new Error(`API request failed: ${response.status}`);
    }

    const data = await response.json();

    if (data.response_code !== 0) {
        throw new Error("The API could not provide questions.");
    }

    // Decode all question text and answers
    return data.results.map(question => ({
        question: decodeText(question.question),
        correct_answer: decodeText(question.correct_answer),
        incorrect_answers: question.incorrect_answers.map(decodeText)
    }));
}

// Send JSON response
function sendJSON(res, statusCode, data) {
    res.writeHead(statusCode, {
        "Content-Type": "application/json"
    });

    res.end(JSON.stringify(data));
}

// Create HTTP server
const server = http.createServer(async (req, res) => {

    const requestURL = new URL(
        req.url,
        `http://${req.headers.host}`
    );

    // Serve the website
    if (
        requestURL.pathname === "/" ||
        requestURL.pathname === "/index.html"
    ) {
        const filePath = path.join(publicFolder, "index.html");

        fs.readFile(filePath, "utf8", (error, data) => {

            if (error) {
                res.writeHead(500, {
                    "Content-Type": "text/plain"
                });

                res.end("Unable to load the website.");
                return;
            }

            res.writeHead(200, {
                "Content-Type": "text/html"
            });

            res.end(data);
        });

        return;
    }

    // Quiz API route
    if (requestURL.pathname === "/api/quiz") {

        try {

            const amount =
                requestURL.searchParams.get("amount") || "10";

            const category =
                requestURL.searchParams.get("category") || "";

            const difficulty =
                requestURL.searchParams.get("difficulty") || "";

            const questions = await getQuizQuestions(
                amount,
                category,
                difficulty
            );

            sendJSON(res, 200, {
                success: true,
                questions
            });

        } catch (error) {

            console.error("API ERROR:", error);

            sendJSON(res, 500, {
                success: false,
                message: error.message
            });
        }

        return;
    }

    // Page not found
    res.writeHead(404, {
        "Content-Type": "application/json"
    });

    res.end(JSON.stringify({
        success: false,
        message: "Page not found."
    }));
});

// Start server
server.listen(PORT, "0.0.0.0", () => {
    console.log(`QuizForge running on port ${PORT}`);
});