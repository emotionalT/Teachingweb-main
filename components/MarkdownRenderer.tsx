"use client";

import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

type Props = {
  content: string;
  className?: string;
};

export default function MarkdownRenderer({ content, className }: Props) {
  return (
    <div className={`markdown-content ${className || ""}`}>
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          // 自定义链接在新标签页打开
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
          // 自定义代码块样式
          code: ({ className, children, ...props }) => {
            const match = /language-(\w+)/.exec(className || "");
            return match ? (
              <pre className="code-block">
                <code className={className} {...props}>
                  {children}
                </code>
              </pre>
            ) : (
              <code className="inline-code" {...props}>
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
      <style jsx global>{`
        .markdown-content {
          line-height: 1.7;
          color: #334155;
        }
        .markdown-content h1 {
          font-size: 1.75rem;
          font-weight: 800;
          margin: 1.5rem 0 1rem;
          color: #0f172a;
        }
        .markdown-content h2 {
          font-size: 1.5rem;
          font-weight: 700;
          margin: 1.25rem 0 0.75rem;
          color: #0f172a;
        }
        .markdown-content h3 {
          font-size: 1.25rem;
          font-weight: 700;
          margin: 1rem 0 0.5rem;
          color: #0f172a;
        }
        .markdown-content p {
          margin: 0.75rem 0;
        }
        .markdown-content ul,
        .markdown-content ol {
          margin: 0.75rem 0;
          padding-left: 1.5rem;
        }
        .markdown-content li {
          margin: 0.25rem 0;
        }
        .markdown-content blockquote {
          border-left: 4px solid #1e3a8a;
          padding-left: 1rem;
          margin: 1rem 0;
          color: #64748b;
          background: #f8fafc;
          padding: 0.75rem 1rem;
          border-radius: 0 8px 8px 0;
        }
        .markdown-content a {
          color: #1e3a8a;
          text-decoration: underline;
        }
        .markdown-content a:hover {
          color: #1e40af;
        }
        .markdown-content img {
          max-width: 100%;
          border-radius: 8px;
          margin: 1rem 0;
        }
        .markdown-content table {
          width: 100%;
          border-collapse: collapse;
          margin: 1rem 0;
        }
        .markdown-content th,
        .markdown-content td {
          border: 1px solid #e2e8f0;
          padding: 0.5rem 0.75rem;
          text-align: left;
        }
        .markdown-content th {
          background: #f8fafc;
          font-weight: 700;
        }
        .markdown-content .code-block {
          background: #1e293b;
          color: #e2e8f0;
          padding: 1rem;
          border-radius: 8px;
          overflow-x: auto;
          margin: 1rem 0;
        }
        .markdown-content .code-block code {
          font-family: "JetBrains Mono", "Fira Code", monospace;
          font-size: 0.875rem;
        }
        .markdown-content .inline-code {
          background: #f1f5f9;
          color: #dc2626;
          padding: 0.125rem 0.375rem;
          border-radius: 4px;
          font-family: "JetBrains Mono", "Fira Code", monospace;
          font-size: 0.875em;
        }
        .markdown-content hr {
          border: none;
          border-top: 1px solid #e2e8f0;
          margin: 1.5rem 0;
        }
        /* KaTeX 样式调整 */
        .markdown-content .katex {
          font-size: 1.1em;
        }
        .markdown-content .katex-display {
          margin: 1rem 0;
          overflow-x: auto;
          overflow-y: hidden;
        }
      `}</style>
    </div>
  );
}
