const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function check() {
  const taskId = "cmjthtj2o000l5wqt4g8bvrew";

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      references: {
        include: {
          contentBlock: true,
          questionSet: {
            include: {
              questions: {
                include: {
                  question: true
                }
              }
            }
          },
          section: {
            include: {
              contentBlocks: true,
              questionSets: {
                include: {
                  questions: true
                }
              }
            }
          }
        }
      }
    }
  });

  console.log("\n任务引用:\n");
  console.log("Total references: " + task.references.length);

  task.references.forEach((ref, i) => {
    console.log("\n引用 " + (i+1) + ":");
    console.log("  ID: " + ref.id);
    console.log("  contentBlockId: " + (ref.contentBlockId || "null"));
    console.log("  questionSetId: " + (ref.questionSetId || "null"));
    console.log("  sectionId: " + (ref.sectionId || "null"));

    if (ref.contentBlock) {
      const block = ref.contentBlock;
      console.log("  类型: ContentBlock");
      console.log("  标题: " + block.title);
      console.log("  内容前200字符:");
      console.log("  " + block.content.substring(0, 200));
      console.log("");
    } else if (ref.questionSet) {
      console.log("  类型: QuestionSet");
      console.log("  名称: " + ref.questionSet.name);
      console.log("  题目数: " + ref.questionSet.questions.length);
      console.log("");
    } else if (ref.section) {
      console.log("  类型: Section");
      console.log("  名称: " + ref.section.name);
      console.log("  ContentBlocks数: " + ref.section.contentBlocks.length);
      console.log("  QuestionSets数: " + ref.section.questionSets.length);
      console.log("");

      if (ref.section.contentBlocks.length > 0) {
        console.log("  第一个ContentBlock:");
        const block = ref.section.contentBlocks[0];
        console.log("    标题: " + block.title);
        console.log("    内容前200字符:");
        console.log("    " + block.content.substring(0, 200));
        console.log("");
      }
    } else {
      console.log("  类型: Unknown");
    }
  });

  await prisma.$disconnect();
}

check();
