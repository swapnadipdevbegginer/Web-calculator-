
"use strict";

// =====================================
// SCIENTIFIC CALCULATOR
// =====================================

const expressionDisplay = document.getElementById("expression");
const resultDisplay = document.getElementById("result");
const modeDisplay = document.getElementById("mode");

const degBtn = document.getElementById("degBtn");
const radBtn = document.getElementById("radBtn");

let expression = "";
let isDegree = true;
let justCalculated = false;

// =====================================
// DISPLAY
// =====================================

function updateDisplay() {
    expressionDisplay.textContent = expression;
    modeDisplay.textContent = isDegree ? "DEG" : "RAD";
}

function showResult(value) {
    resultDisplay.classList.remove("error");

    if (!Number.isFinite(value)) {
        throw new Error("Math error");
    }

    // Avoid floating-point display noise.
    const rounded = Number(value.toPrecision(12));

    resultDisplay.textContent = rounded.toLocaleString("en-US", {
        maximumFractionDigits: 10,
        useGrouping: false
    });

    return rounded;
}

function showError(message) {
    resultDisplay.textContent = message;
    resultDisplay.classList.add("error");
}

// =====================================
// INPUT
// =====================================

function appendValue(value) {
    if (justCalculated) {
        const continuesWithOperator =
            ["+", "-", "*", "/", "^", "%"].includes(value);

        if (!continuesWithOperator) {
            expression = "";
        }

        justCalculated = false;
    }

    expression += value;
    updateDisplay();
    previewResult();
}

function clearCalculator() {
    expression = "";
    justCalculated = false;

    resultDisplay.textContent = "0";
    resultDisplay.classList.remove("error");

    updateDisplay();
}

function deleteLast() {
    if (justCalculated) {
        expression = "";
        justCalculated = false;
    } else {
        expression = expression.slice(0, -1);
    }

    updateDisplay();
    previewResult();
}

function toggleSign() {
    if (!expression) return;

    expression = `-(${expression})`;
    justCalculated = false;

    updateDisplay();
    previewResult();
}

// =====================================
// MATHEMATICAL PARSER
// =====================================

const functions = [
    "sin", "cos", "tan",
    "asin", "acos", "atan",
    "sqrt", "cbrt",
    "log", "ln", "abs", "exp"
];

function tokenize(input) {
    const tokens = [];

    const regex =
        /\s*(?:(\d+(?:\.\d*)?|\.\d+)(?:[eE]([+-]?\d+))?|([a-zA-Z]+)|(\+|-|\*|\/|\^|\(|\)|%))/gy;

    let position = 0;

    while (position < input.length) {
        regex.lastIndex = position;

        const match = regex.exec(input);

        if (!match) {
            throw new Error("Invalid input");
        }

        position = regex.lastIndex;

        if (match[1] !== undefined) {
            const number = Number(
                match[1] + (match[2] !== undefined ? "e" + match[2] : "")
            );

            if (!Number.isFinite(number)) {
                throw new Error("Invalid number");
            }

            tokens.push({ type: "number", value: number });
        } else if (match[3] !== undefined) {
            tokens.push({
                type: "identifier",
                value: match[3].toLowerCase()
            });
        } else {
            tokens.push({
                type: "operator",
                value: match[4]
            });
        }
    }

    return tokens;
}

class Parser {
    constructor(tokens) {
        this.tokens = tokens;
        this.position = 0;
    }

    peek() {
        return this.tokens[this.position];
    }

    take() {
        return this.tokens[this.position++];
    }

    match(value) {
        if (this.peek()?.value === value) {
            this.take();
            return true;
        }

        return false;
    }

    parse() {
        if (this.tokens.length === 0) {
            throw new Error("Enter an expression");
        }

        const result = this.expression();

        if (this.position < this.tokens.length) {
            throw new Error("Invalid expression");
        }

        if (!Number.isFinite(result)) {
            throw new Error("Math error");
        }

        return result;
    }

    // Addition and subtraction
    expression() {
        let value = this.term();

        while (true) {
            if (this.match("+")) {
                value += this.term();
            } else if (this.match("-")) {
                value -= this.term();
            } else {
                break;
            }
        }

        return value;
    }

    // Multiplication, division and implicit multiplication
    term() {
        let value = this.unary();

        while (true) {
            if (this.match("*")) {
                value *= this.unary();
            } else if (this.match("/")) {
                const divisor = this.unary();

                if (divisor === 0) {
                    throw new Error("Cannot divide by zero");
                }

                value /= divisor;
            } else {
                const next = this.peek();

                // Examples: 2pi, 2(3+4), 2sin(30)
                const implicitMultiplication =
                    next &&
                    (
                        next.type === "number" ||
                        next.type === "identifier" ||
                        next.value === "("
                    );

                if (implicitMultiplication) {
                    value *= this.unary();
                } else {
                    break;
                }
            }
        }

        return value;
    }

    // Unary plus and minus
    unary() {
        if (this.match("+")) {
            return this.unary();
        }

        if (this.match("-")) {
            return -this.unary();
        }

        return this.postfix();
    }

    // Percentage
    postfix() {
        let value = this.power();

        while (this.match("%")) {
            value /= 100;
        }

        return value;
    }

    // Exponents (right associative)
    power() {
        const base = this.primary();

        if (this.match("^")) {
            return Math.pow(base, this.unary());
        }

        return base;
    }

    // Numbers, constants, functions and brackets
    primary() {
        const token = this.take();

        if (!token) {
            throw new Error("Incomplete expression");
        }

        if (token.type === "number") {
            return token.value;
        }

        if (token.value === "(") {
            const value = this.expression();

            if (!this.match(")")) {
                throw new Error("Missing closing bracket");
            }

            return value;
        }

        if (token.type === "identifier") {
            const name = token.value;

            if (name === "pi") return Math.PI;
            if (name === "e") return Math.E;

            if (functions.includes(name)) {
                if (!this.match("(")) {
                    throw new Error("Function needs brackets");
                }

                const argument = this.expression();

                if (!this.match(")")) {
                    throw new Error("Missing closing bracket");
                }

                return this.calculateFunction(name, argument);
            }
        }

        throw new Error("Invalid expression");
    }

    // Scientific functions
    calculateFunction(name, x) {
        const toRadians = value =>
            isDegree ? value * Math.PI / 180 : value;

        const fromRadians = value =>
            isDegree ? value * 180 / Math.PI : value;

        switch (name) {
            case "sin":
                return Math.sin(toRadians(x));

            case "cos":
                return Math.cos(toRadians(x));

            case "tan":
                if (Math.abs(Math.cos(toRadians(x))) < 1e-12) {
                    throw new Error("Undefined tangent");
                }
                return Math.tan(toRadians(x));

            case "asin":
                if (x < -1 || x > 1) {
                    throw new Error("Domain error");
                }
                return fromRadians(Math.asin(x));

            case "acos":
                if (x < -1 || x > 1) {
                    throw new Error("Domain error");
                }
                return fromRadians(Math.acos(x));

            case "atan":
                return fromRadians(Math.atan(x));

            case "sqrt":
                if (x < 0) throw new Error("Invalid square root");
                return Math.sqrt(x);

            case "cbrt":
                return Math.cbrt(x);

            case "log":
                if (x <= 0) throw new Error("Log domain error");
                return Math.log10(x);

            case "ln":
                if (x <= 0) throw new Error("Log domain error");
                return Math.log(x);

            case "abs":
                return Math.abs(x);

            case "exp":
                return Math.exp(x);

            default:
                throw new Error("Unknown function");
        }
    }
}

// =====================================
// CALCULATION
// =====================================

function calculate(input) {
    const tokens = tokenize(input);
    const parser = new Parser(tokens);

    return parser.parse();
}

function previewResult() {
    if (!expression) {
        resultDisplay.textContent = "0";
        resultDisplay.classList.remove("error");
        return;
    }

    try {
        const result = calculate(expression);

        resultDisplay.classList.remove("error");
        resultDisplay.textContent =
            Number(result.toPrecision(12)).toString();

    } catch (error) {
        // Keep the previous preview while typing.
    }
}

function calculateFinal() {
    if (!expression) return;

    try {
        const originalExpression = expression;
        const result = calculate(expression);

        const formatted = Number(result.toPrecision(12)).toString();

        showResult(result);

        expressionDisplay.textContent = originalExpression;
        expression = formatted;
        justCalculated = true;

    } catch (error) {
        showError(error.message || "Invalid expression");
    }
}

// =====================================
// BUTTON EVENTS
// =====================================

document.querySelectorAll("[data-value]").forEach(button => {
    button.addEventListener("click", () => {
        const value = button.dataset.value;

        if (value === "(-)") {
            toggleSign();
        } else {
            appendValue(value);
        }
    });
});

document.querySelectorAll("[data-action]").forEach(button => {
    button.addEventListener("click", () => {
        const action = button.dataset.action;

        switch (action) {
            case "clear":
                clearCalculator();
                break;

            case "delete":
                deleteLast();
                break;

            case "calculate":
                calculateFinal();
                break;
        }
    });
});

// =====================================
// DEGREE / RADIAN MODE
// =====================================

function setAngleMode(degrees) {
    isDegree = degrees;

    degBtn.classList.toggle("active", degrees);
    radBtn.classList.toggle("active", !degrees);

    updateDisplay();
    previewResult();
}

degBtn.addEventListener("click", () => setAngleMode(true));
radBtn.addEventListener("click", () => setAngleMode(false));

// =====================================
// KEYBOARD SUPPORT
// =====================================

document.addEventListener("keydown", event => {
    const key = event.key;

    if (/^[0-9.]$/.test(key)) {
        appendValue(key);
        return;
    }

    if (["+", "-", "*", "/", "^", "%", "(", ")"].includes(key)) {
        appendValue(key);
        return;
    }

    if (key === "Enter" || key === "=") {
        event.preventDefault();
        calculateFinal();
        return;
    }

    if (key === "Backspace") {
        deleteLast();
        return;
    }

    if (key === "Escape") {
        clearCalculator();
    }
});

// =====================================
// INITIALIZATION
// =====================================

updateDisplay();
clearCalculator();

console.log("Scientific Calculator initialized successfully.");
