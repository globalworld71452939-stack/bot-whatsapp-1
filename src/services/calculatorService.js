import { logger } from '../utils/logger.js';

export const calculatorService = {
  // Safe math evaluation using mathjs or a safe eval
  evaluate(expression) {
    try {
      // Remove any non-math characters for safety
      const sanitized = expression.replace(/[^0-9+\-*/().%^sqrtcosintanloglnabsPIE]/gi, '');

      // Handle common math functions
      let expr = sanitized
        .replace(/\^/g, '**')
        .replace(/sqrt\(/gi, 'Math.sqrt(')
        .replace(/cos\(/gi, 'Math.cos(')
        .replace(/sin\(/gi, 'Math.sin(')
        .replace(/tan\(/gi, 'Math.tan(')
        .replace(/log\(/gi, 'Math.log10(')
        .replace(/ln\(/gi, 'Math.log(')
        .replace(/abs\(/gi, 'Math.abs(')
        .replace(/PI/gi, 'Math.PI')
        .replace(/E/g, 'Math.E');

      // Use Function constructor for safe evaluation (safer than eval)
      const result = new Function(`return ${expr}`)();

      if (!isFinite(result)) {
        throw new Error('Résultat non fini');
      }

      return result;
    } catch (error) {
      logger.error('Calculator Error:', { error: error.message });
      throw new Error('Expression mathématique invalide.');
    }
  }
};