const math = require('mathjs');

// 复制 FunctionWidget 中的函数
function addImplicitMultiplication(expr, paramNames) {
  let result = expr;

  // 数字后面跟变量或括号: 2x → 2*x, 2(x) → 2*(x)
  result = result.replace(/(\d)([a-zA-Z(])/g, '$1*$2');

  // 变量后面跟括号: x(x+1) → x*(x+1)
  result = result.replace(/([a-zA-Z])(\()/g, '$1*$2');

  // 右括号后面跟左括号或变量: (x)(y) → (x)*(y), (x)y → (x)*y
  result = result.replace(/(\))([a-zA-Z(])/g, '$1*$2');

  // 参数后面跟 x: ax → a*x, bx → b*x, ax^2 → a*x^2
  paramNames.forEach(param => {
    // 单字母参数后跟 x
    const regex = new RegExp(`(${param})([x])`, 'g');
    result = result.replace(regex, '$1*$2');
  });

  // x 后面跟参数: xa → x*a (较少见但支持)
  paramNames.forEach(param => {
    const regex = new RegExp(`([x])(${param})`, 'g');
    result = result.replace(regex, '$1*$2');
  });

  // 处理连续字母之间的乘法 (但要避免破坏函数名如 sin, cos, sqrt 等)
  // 只处理单字母变量之间的情况
  const mathFunctions = ['sin', 'cos', 'tan', 'sqrt', 'log', 'exp', 'abs', 'ceil', 'floor', 'round', 'pi'];

  // 暂时替换函数名
  const placeholders = {};
  mathFunctions.forEach((fn, i) => {
    const placeholder = `__FUNC${i}__`;
    placeholders[placeholder] = fn;
    result = result.replace(new RegExp(fn, 'g'), placeholder);
  });

  // 单字母之间添加乘号 (排除已经有运算符的情况)
  // 例如: ab → a*b, xy → x*y
  result = result.replace(/([a-zA-Z])([a-zA-Z])/g, (match, a, b) => {
    // 如果是占位符的一部分，不处理
    if (match.includes('_')) return match;
    return `${a}*${b}`;
  });

  // 恢复函数名
  Object.entries(placeholders).forEach(([placeholder, fn]) => {
    result = result.replace(new RegExp(placeholder, 'g'), fn);
  });

  return result;
}

// 测试
const formula = "y = ax^2 + bx + c";
const params = { a: 1, b: 1, c: 1 };
const paramNames = Object.keys(params);

console.log("原始公式:", formula);

// 提取 y = ... 右侧部分
let expr = formula.includes("=") ? formula.split("=")[1].trim() : formula;
console.log("右侧表达式:", expr);

// 添加隐式乘法
expr = addImplicitMultiplication(expr, paramNames);
console.log("添加隐式乘法后:", expr);

// 替换参数
paramNames.forEach(param => {
  const regex = new RegExp(`\\b${param}\\b`, "g");
  expr = expr.replace(regex, params[param].toString());
});
console.log("替换参数后:", expr);

// 检查是否还有未定义的字母变量（除了 x）
const undefinedVars = expr.match(/\b[a-wyzA-WYZ]\b/g);
if (undefinedVars && undefinedVars.length > 0) {
  console.log("未定义的参数:", [...new Set(undefinedVars)]);
} else {
  console.log("没有未定义的参数");
}

// 尝试计算 x=0 时的值
try {
  const scope = { x: 0 };
  const result = math.evaluate(expr, scope);
  console.log("x=0 时的值:", result);
} catch (e) {
  console.log("计算错误:", e.message);
}

// 尝试计算 x=1 时的值
try {
  const scope = { x: 1 };
  const result = math.evaluate(expr, scope);
  console.log("x=1 时的值:", result);
} catch (e) {
  console.log("计算错误:", e.message);
}
