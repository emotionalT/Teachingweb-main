"use client";

import { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

interface LaTeXRendererProps {
  content: string;
  className?: string;
}

interface TikZPicture {
  id: string;
  code: string;
  caption?: string;
}

function parseTikZToSVG(tikzCode: string): string {
  const width = 350;
  const height = 280;
  const centerX = width / 2;
  const centerY = height / 2;
  const scale = 35;

  let svgElements: string[] = [];

  const coordinates: Record<string, { x: number; y: number }> = {};
  const coordDefMatches = tikzCode.matchAll(/\\coordinate\s*\(([^)]+)\)\s*at\s*\(([^)]+)\)/g);
  for (const match of coordDefMatches) {
    const name = match[1].trim();
    const parts = match[2].split(',').map(s => parseFloat(s.trim()) || 0);
    coordinates[name] = { x: parts[0], y: parts[1] };
  }

  coordinates['O'] = { x: 0, y: 0 };

  const parseColor = (options: string): string => {
    if (options.includes('red')) return '#dc2626';
    if (options.includes('blue')) return '#2563eb';
    if (options.includes('green')) return '#16a34a';
    if (options.includes('orange')) return '#ea580c';
    if (options.includes('purple')) return '#9333ea';
    if (options.includes('teal')) return '#0d9488';
    if (options.includes('gray')) return '#6b7280';
    if (options.includes('black')) return '#1f2937';
    if (options.includes('cyan')) return '#06b6d4';
    if (options.includes('yellow')) return '#ca8a04';
    return '#12372A';
  };

  const parseStrokeWidth = (options: string): number => {
    if (options.includes('very thick')) return 4;
    if (options.includes('thick')) return 3;
    if (options.includes('thin')) return 1;
    if (options.includes('very thin')) return 0.5;
    return 2;
  };

  const parseDashArray = (options: string): string => {
    if (options.includes('dashed')) return '8,4';
    if (options.includes('dotted')) return '2,2';
    return '';
  };

  const parsePoint = (coord: string): { x: number; y: number } | null => {
    const trimmed = coord.trim();

    if (coordinates[trimmed]) {
      return coordinates[trimmed];
    }

    const parts = trimmed.split(',').map(s => s.trim());
    if (parts.length === 2) {
      const x = parseFloat(parts[0]) || 0;
      const y = parseFloat(parts[1]) || 0;
      return { x, y };
    }

    return null;
  };

  const toSvgPoint = (p: { x: number; y: number }) => ({
    x: centerX + p.x * scale,
    y: centerY - p.y * scale
  });

  const drawMatches = tikzCode.matchAll(/\\draw\s*(\[[^\]]*\])?\s*([^;]+);/g);

  for (const match of drawMatches) {
    const options = match[1] || '';
    const pathSpec = match[2].trim();

    const color = parseColor(options);
    const strokeWidth = parseStrokeWidth(options);
    const dashArray = parseDashArray(options);
    const hasArrow = options.includes('->') || options.includes('-Latex') || options.includes('stealth');
    const hasBackArrow = options.includes('<-') || options.includes('<->');

    const coordMatches = pathSpec.matchAll(/\(([^)]+)\)/g);
    const points: { x: number; y: number }[] = [];

    for (const coord of coordMatches) {
      const p = parsePoint(coord[1]);
      if (p) points.push(toSvgPoint(p));
    }

    const circleMatch = pathSpec.match(/circle\s*\(([^)]+)\)/);
    if (circleMatch && points.length > 0) {
      const radiusStr = circleMatch[1].replace(/[^\d.]/g, '');
      const radius = (parseFloat(radiusStr) || 1) * scale;
      svgElements.push(`<circle cx="${points[0].x}" cy="${points[0].y}" r="${radius}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" ${dashArray ? `stroke-dasharray="${dashArray}"` : ''}/>`);
      continue;
    }

    const rectMatch = pathSpec.match(/rectangle\s*\(([^)]+)\)/);
    if (rectMatch && points.length > 0) {
      const endPoint = parsePoint(rectMatch[1]);
      if (endPoint) {
        const end = toSvgPoint(endPoint);
        const rectX = Math.min(points[0].x, end.x);
        const rectY = Math.min(points[0].y, end.y);
        const rectW = Math.abs(end.x - points[0].x);
        const rectH = Math.abs(end.y - points[0].y);
        svgElements.push(`<rect x="${rectX}" y="${rectY}" width="${rectW}" height="${rectH}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" ${dashArray ? `stroke-dasharray="${dashArray}"` : ''} rx="4"/>`);
        continue;
      }
    }

    if (points.length >= 2) {
      const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
      const isClosed = pathSpec.includes('cycle');
      const finalPath = isClosed ? pathD + ' Z' : pathD;

      svgElements.push(`<path d="${finalPath}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" ${dashArray ? `stroke-dasharray="${dashArray}"` : ''} stroke-linecap="round" stroke-linejoin="round"/>`);

      if (hasArrow && points.length >= 2) {
        const lastIdx = points.length - 1;
        const angle = Math.atan2(points[lastIdx].y - points[lastIdx - 1].y, points[lastIdx].x - points[lastIdx - 1].x);
        const arrowSize = 10;
        const ax = points[lastIdx].x;
        const ay = points[lastIdx].y;
        svgElements.push(`<polygon points="${ax},${ay} ${ax - arrowSize * Math.cos(angle - 0.4)},${ay - arrowSize * Math.sin(angle - 0.4)} ${ax - arrowSize * Math.cos(angle + 0.4)},${ay - arrowSize * Math.sin(angle + 0.4)}" fill="${color}"/>`);
      }

      if (hasBackArrow && points.length >= 2) {
        const angle = Math.atan2(points[0].y - points[1].y, points[0].x - points[1].x);
        const arrowSize = 10;
        const ax = points[0].x;
        const ay = points[0].y;
        svgElements.push(`<polygon points="${ax},${ay} ${ax - arrowSize * Math.cos(angle - 0.4)},${ay - arrowSize * Math.sin(angle - 0.4)} ${ax - arrowSize * Math.cos(angle + 0.4)},${ay - arrowSize * Math.sin(angle + 0.4)}" fill="${color}"/>`);
      }
    }
  }

  const fillMatches = tikzCode.matchAll(/\\fill\s*(\[[^\]]*\])?\s*\(([^)]+)\)\s*(circle|rectangle)?/g);
  for (const match of fillMatches) {
    const options = match[1] || '';
    const color = parseColor(options);
    const p = parsePoint(match[2]);

    if (p) {
      const svgP = toSvgPoint(p);
      svgElements.push(`<circle cx="${svgP.x}" cy="${svgP.y}" r="4" fill="${color}"/>`);
    }
  }

  const nodeMatches = tikzCode.matchAll(/\\node\s*(\[[^\]]*\])?\s*(?:at\s*)?\(([^)]+)\)\s*(\[[^\]]*\])?\s*\{([^}]*)\}/g);
  for (const match of nodeMatches) {
    const options = (match[1] || '') + (match[3] || '');
    const p = parsePoint(match[2]);
    let text = match[4]
      .replace(/\$([^$]+)\$/g, '$1')  // 移除 $ 符号
      .replace(/\\vec\{([^}]+)\}/g, '$1→')
      .replace(/\\langle/g, '⟨')
      .replace(/\\rangle/g, '⟩')
      .replace(/\\\\/g, ' ')
      .trim();

    if (p) {
      const svgP = toSvgPoint(p);

      let dx = 0, dy = 0;
      if (options.includes('above')) dy = -18;
      if (options.includes('below')) dy = 18;
      if (options.includes('left')) dx = -15;
      if (options.includes('right')) dx = 15;

      const hasBox = options.includes('draw') || options.includes('box');

      if (hasBox) {
        const padding = 8;
        const textWidth = text.length * 7;
        const textHeight = 20;
        svgElements.push(`<rect x="${svgP.x + dx - textWidth / 2 - padding}" y="${svgP.y + dy - textHeight / 2 - padding}" width="${textWidth + padding * 2}" height="${textHeight + padding * 2}" fill="white" stroke="#374151" stroke-width="1" rx="4"/>`);
      }

      svgElements.push(`<text x="${svgP.x + dx}" y="${svgP.y + dy}" text-anchor="middle" dominant-baseline="middle" font-size="13" font-family="serif" fill="#12372A">${text}</text>`);
    }
  }

  if (svgElements.length === 0) {
    svgElements.push(`<line x1="30" y1="${centerY}" x2="${width - 30}" y2="${centerY}" stroke="#d1d5db" stroke-width="1"/>`);
    svgElements.push(`<line x1="${centerX}" y1="30" x2="${centerX}" y2="${height - 30}" stroke="#d1d5db" stroke-width="1"/>`);
    svgElements.push(`<text x="${centerX}" y="${centerY}" text-anchor="middle" fill="#9ca3af" font-size="14">TikZ 图形</text>`);
  }

  return `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" style="background: #fafafa; border-radius: 8px; border: 1px solid #e5e7eb; max-width: 100%;">
    <!-- 网格 -->
    <defs>
      <pattern id="tikzgrid" width="${scale}" height="${scale}" patternUnits="userSpaceOnUse">
        <path d="M ${scale} 0 L 0 0 0 ${scale}" fill="none" stroke="#f3f4f6" stroke-width="0.5"/>
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#tikzgrid)"/>
    <!-- 坐标轴 -->
    <line x1="0" y1="${centerY}" x2="${width}" y2="${centerY}" stroke="#e5e7eb" stroke-width="1"/>
    <line x1="${centerX}" y1="0" x2="${centerX}" y2="${height}" stroke="#e5e7eb" stroke-width="1"/>
    <!-- 图形元素 -->
    ${svgElements.join('\n    ')}
  </svg>`;
}

/**
 * 提取 TikZ/PGFPlots 图形并替换为占位符
 */
function extractTikZPictures(latex: string): { content: string; pictures: TikZPicture[] } {
  const pictures: TikZPicture[] = [];
  let counter = 0;

  // 匹配 figure 环境（包含 tikzpicture）
  let result = latex.replace(
    /\\begin\{figure\}(\[[^\]]*\])?([\s\S]*?)\\end\{figure\}/g,
    (_match, _options, content) => {
      // 提取 caption
      const captionMatch = content.match(/\\caption\{([^}]*)\}/);
      const caption = captionMatch ? captionMatch[1] : undefined;

      // 提取 tikzpicture
      const tikzMatch = content.match(/\\begin\{tikzpicture\}([\s\S]*?)\\end\{tikzpicture\}/);
      if (tikzMatch) {
        const id = `tikz_${counter++}`;
        pictures.push({ id, code: tikzMatch[1].trim(), caption });
        return `\n\n{{${id}}}\n\n`;
      }

      return _match;
    }
  );

  // 匹配独立的 tikzpicture 环境
  result = result.replace(
    /\\begin\{tikzpicture\}([\s\S]*?)\\end\{tikzpicture\}/g,
    (_match, code) => {
      const id = `tikz_${counter++}`;
      pictures.push({ id, code: code.trim() });
      return `\n\n{{${id}}}\n\n`;
    }
  );

  return { content: result, pictures };
}

/**
 * 将 LaTeX 文档命令转换为 Markdown（支持混合模式）
 */
function convertLatexToMarkdown(latex: string): string {
  let result = latex;

  // 移除文档结构命令
  result = result.replace(/\\documentclass(\[.*?\])?\{.*?\}/g, '');
  result = result.replace(/\\usepackage(\[.*?\])?\{.*?\}/g, '');
  result = result.replace(/\\usetikzlibrary\{[^}]*\}/g, '');
  result = result.replace(/\\pgfplotsset\{[^}]*\}/g, '');
  result = result.replace(/\\begin\{document\}/g, '');
  result = result.replace(/\\end\{document\}/g, '');
  result = result.replace(/\\maketitle/g, '');
  result = result.replace(/\\centering/g, '');

  // 标题命令
  result = result.replace(/\\title\{([^}]*)\}/g, '# $1\n');
  result = result.replace(/\\author\{([^}]*)\}/g, '*作者: $1*\n');
  result = result.replace(/\\date\{\\today\}/g, '*日期: ' + new Date().toLocaleDateString('zh-CN') + '*\n');
  result = result.replace(/\\date\{([^}]*)\}/g, '*日期: $1*\n');

  // 章节命令
  result = result.replace(/\\chapter\{([^}]*)\}/g, '# $1\n');
  result = result.replace(/\\section\{([^}]*)\}/g, '## $1\n');
  result = result.replace(/\\subsection\{([^}]*)\}/g, '### $1\n');
  result = result.replace(/\\subsubsection\{([^}]*)\}/g, '#### $1\n');
  result = result.replace(/\\paragraph\{([^}]*)\}/g, '##### $1\n');

  // 文本格式命令
  result = result.replace(/\\textbf\{([^}]*)\}/g, '**$1**');
  result = result.replace(/\\textit\{([^}]*)\}/g, '*$1*');
  result = result.replace(/\\underline\{([^}]*)\}/g, '<u>$1</u>');
  result = result.replace(/\\emph\{([^}]*)\}/g, '*$1*');
  result = result.replace(/\\texttt\{([^}]*)\}/g, '`$1`');
  result = result.replace(/\\textsc\{([^}]*)\}/g, '$1');
  result = result.replace(/\\LaTeX\{\}/g, 'LaTeX');
  result = result.replace(/\\LaTeX/g, 'LaTeX');
  result = result.replace(/\\TeX/g, 'TeX');

  // 数学环境 - 保留为 KaTeX 渲染
  // equation 环境转为 $$ $$
  result = result.replace(/\\begin\{equation\}([\s\S]*?)\\end\{equation\}/g, '\n$$\n$1\n$$\n');
  result = result.replace(/\\begin\{align\}([\s\S]*?)\\end\{align\}/g, '\n$$\n\\begin{aligned}$1\\end{aligned}\n$$\n');
  result = result.replace(/\\begin\{align\*\}([\s\S]*?)\\end\{align\*\}/g, '\n$$\n\\begin{aligned}$1\\end{aligned}\n$$\n');
  result = result.replace(/\\begin\{gather\}([\s\S]*?)\\end\{gather\}/g, '\n$$\n$1\n$$\n');
  result = result.replace(/\\begin\{multline\}([\s\S]*?)\\end\{multline\}/g, '\n$$\n$1\n$$\n');

  // 列表环境
  result = result.replace(/\\begin\{itemize\}/g, '');
  result = result.replace(/\\end\{itemize\}/g, '');
  result = result.replace(/\\begin\{enumerate\}/g, '');
  result = result.replace(/\\end\{enumerate\}/g, '');
  result = result.replace(/\\item\s*/g, '- ');

  // 引用环境
  result = result.replace(/\\begin\{quote\}/g, '> ');
  result = result.replace(/\\end\{quote\}/g, '');
  result = result.replace(/\\begin\{quotation\}/g, '> ');
  result = result.replace(/\\end\{quotation\}/g, '');

  // 代码环境
  result = result.replace(/\\begin\{verbatim\}/g, '```');
  result = result.replace(/\\end\{verbatim\}/g, '```');
  result = result.replace(/\\verb\|([^|]*)\|/g, '`$1`');

  // 特殊字符
  result = result.replace(/\\&/g, '&');
  result = result.replace(/\\%/g, '%');
  result = result.replace(/\\\$/g, '\\$');
  result = result.replace(/\\#/g, '#');
  result = result.replace(/\\_/g, '_');
  result = result.replace(/\\{/g, '{');
  result = result.replace(/\\}/g, '}');
  result = result.replace(/\\~/g, '~');
  result = result.replace(/\\textbackslash/g, '\\');
  result = result.replace(/``/g, '"');
  result = result.replace(/''/g, '"');

  // 换行和空格
  result = result.replace(/\\\\\s*(?!\[)/g, '\n');  // \\ 换行但不是 \\[xxx]
  result = result.replace(/\\newline/g, '\n');
  result = result.replace(/\\par\b/g, '\n\n');
  result = result.replace(/\\hspace\{[^}]*\}/g, ' ');
  result = result.replace(/\\vspace\{[^}]*\}/g, '\n');
  result = result.replace(/\\noindent/g, '');
  result = result.replace(/\\quad/g, '  ');
  result = result.replace(/\\qquad/g, '    ');

  // 水平线
  result = result.replace(/\\hrule/g, '\n---\n');
  result = result.replace(/\\hline/g, '---');

  // 脚注
  result = result.replace(/\\footnote\{([^}]*)\}/g, ' (*$1*)');

  // 引用
  result = result.replace(/\\cite\{([^}]*)\}/g, '[$1]');
  result = result.replace(/\\ref\{([^}]*)\}/g, '[$1]');
  result = result.replace(/\\label\{([^}]*)\}/g, '');

  // 图片
  result = result.replace(/\\includegraphics(\[.*?\])?\{([^}]*)\}/g, '![]($2)');

  // caption（独立的）
  result = result.replace(/\\caption\{([^}]*)\}/g, '\n*$1*\n');

  // 清理多余空行
  result = result.replace(/\n{3,}/g, '\n\n');

  return result.trim();
}

/**
 * 检测内容是否包含 LaTeX 文档命令
 */
function isLaTeXDocument(content: string): boolean {
  return /\\documentclass|\\begin\{document\}|\\section\{|\\subsection\{|\\begin\{tikzpicture\}|\\begin\{equation\}|\\begin\{align\}/.test(content);
}

/**
 * LaTeX/Markdown 混合渲染组件
 */
export default function LaTeXRenderer({ content, className }: LaTeXRendererProps) {
  // 判断是否需要 LaTeX 转换
  const needsLatexConversion = useMemo(() => isLaTeXDocument(content), [content]);

  // 提取 TikZ 图形
  const { content: contentWithoutTikZ, pictures } = useMemo(
    () => extractTikZPictures(content),
    [content]
  );

  // 转换 LaTeX 到 Markdown（如果需要）
  const markdown = useMemo(
    () => needsLatexConversion ? convertLatexToMarkdown(contentWithoutTikZ) : contentWithoutTikZ,
    [contentWithoutTikZ, needsLatexConversion]
  );

  // 渲染 TikZ 图形
  const tikzSVGs = useMemo(() => {
    const svgs: Record<string, { svg: string; caption?: string }> = {};
    for (const pic of pictures) {
      svgs[pic.id] = {
        svg: parseTikZToSVG(pic.code),
        caption: pic.caption
      };
    }
    return svgs;
  }, [pictures]);

  // 替换 TikZ 占位符为 SVG
  const renderContent = () => {
    if (pictures.length === 0) {
      return (
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkMath]}
          rehypePlugins={[rehypeKatex]}
          components={markdownComponents}
        >
          {markdown || '*暂无内容...*'}
        </ReactMarkdown>
      );
    }

    // 分割内容，插入 TikZ 图形
    const parts = markdown.split(/(\{\{tikz_\d+\}\})/g);

    return (
      <>
        {parts.map((part, index) => {
          const tikzMatch = part.match(/\{\{(tikz_\d+)\}\}/);
          if (tikzMatch && tikzSVGs[tikzMatch[1]]) {
            const { svg, caption } = tikzSVGs[tikzMatch[1]];
            return (
              <figure
                key={index}
                style={{
                  margin: '20px 0',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <div dangerouslySetInnerHTML={{ __html: svg }} />
                {caption && (
                  <figcaption style={{
                    fontSize: '13px',
                    color: '#64748b',
                    fontStyle: 'italic',
                    textAlign: 'center'
                  }}>
                    {caption}
                  </figcaption>
                )}
              </figure>
            );
          }

          if (part.trim()) {
            return (
              <ReactMarkdown
                key={index}
                remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[rehypeKatex]}
                components={markdownComponents}
              >
                {part}
              </ReactMarkdown>
            );
          }

          return null;
        })}
      </>
    );
  };

  return (
    <div className={className}>
      {renderContent()}
    </div>
  );
}

// Markdown 组件样式
const markdownComponents = {
  h1: ({ node, ...props }: any) => <h1 style={{ fontSize: 32, fontWeight: 900, marginTop: 24, marginBottom: 16, color: '#12372A', borderBottom: '2px solid #ADBC9F', paddingBottom: 8 }} {...props} />,
  h2: ({ node, ...props }: any) => <h2 style={{ fontSize: 24, fontWeight: 900, marginTop: 20, marginBottom: 12, color: '#12372A', borderBottom: '1px solid #e2e8f0', paddingBottom: 6 }} {...props} />,
  h3: ({ node, ...props }: any) => <h3 style={{ fontSize: 20, fontWeight: 900, marginTop: 16, marginBottom: 10, color: '#12372A' }} {...props} />,
  h4: ({ node, ...props }: any) => <h4 style={{ fontSize: 18, fontWeight: 700, marginTop: 14, marginBottom: 8, color: '#12372A' }} {...props} />,
  strong: ({ node, ...props }: any) => <strong style={{ fontWeight: 900, color: '#12372A' }} {...props} />,
  em: ({ node, ...props }: any) => <em style={{ fontStyle: 'italic', color: '#475569' }} {...props} />,
  code: ({ node, inline, ...props }: any) =>
    inline
      ? <code style={{ background: '#fbfbea', padding: '2px 6px', borderRadius: 4, fontSize: 13, fontFamily: 'monospace', color: '#be123c', border: '1px solid #fef08a' }} {...props} />
      : <code style={{ display: 'block', background: '#1e293b', padding: 16, borderRadius: 8, fontSize: 13, fontFamily: 'monospace', color: '#e2e8f0', overflow: 'auto', marginBottom: 12 }} {...props} />,
  pre: ({ node, ...props }: any) => <pre style={{ background: '#1e293b', padding: 0, borderRadius: 8, marginBottom: 12, overflow: 'auto' }} {...props} />,
  ul: ({ node, ...props }: any) => <ul style={{ marginLeft: 24, marginBottom: 12, listStyleType: 'disc', color: '#334155' }} {...props} />,
  ol: ({ node, ...props }: any) => <ol style={{ marginLeft: 24, marginBottom: 12, listStyleType: 'decimal', color: '#334155' }} {...props} />,
  li: ({ node, ...props }: any) => <li style={{ marginBottom: 6, lineHeight: 1.7 }} {...props} />,
  blockquote: ({ node, ...props }: any) => <blockquote style={{ borderLeft: '4px solid #ADBC9F', paddingLeft: 16, marginLeft: 0, marginBottom: 12, color: '#64748b', fontStyle: 'italic', background: '#f8fafc', padding: '8px 16px', borderRadius: '0 4px 4px 0' }} {...props} />,
  p: ({ node, ...props }: any) => <p style={{ marginBottom: 12, lineHeight: 1.8, color: '#334155' }} {...props} />,
  hr: ({ node, ...props }: any) => <hr style={{ border: 'none', borderTop: '2px solid #e2e8f0', marginTop: 20, marginBottom: 20 }} {...props} />,
};
