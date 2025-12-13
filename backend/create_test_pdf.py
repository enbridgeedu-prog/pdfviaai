from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter

# Create a test PDF
pdf_file = "test_document.pdf"
c = canvas.Canvas(pdf_file, pagesize=letter)

# Add some content
c.setFont("Helvetica", 24)
c.drawString(100, 750, "PDFviaAI Test Document")

c.setFont("Helvetica", 12)
c.drawString(100, 700, "This is a test PDF for the PDFviaAI Professional Editor.")
c.drawString(100, 680, "You can use this to test all annotation tools.")
c.drawString(100, 660, "Try adding rectangles, circles, text, and highlights!")

# Add more content on page 1
c.setFont("Helvetica", 14)
c.drawString(100, 620, "Page 1 Content:")
c.setFont("Helvetica", 10)
for i in range(20):
    c.drawString(100, 600 - (i * 20), f"Line {i+1}: This is sample text for testing annotations.")

c.showPage()

# Page 2
c.setFont("Helvetica", 24)
c.drawString(100, 750, "Page 2: More Test Content")
c.setFont("Helvetica", 12)
c.drawString(100, 700, "This is the second page of the test document.")
c.drawString(100, 680, "Try navigating between pages using the controls.")

c.setFont("Helvetica", 10)
for i in range(25):
    c.drawString(100, 650 - (i * 15), f"Sample content line {i+1} on page 2.")

c.save()
print(f"✅ Test PDF created: {pdf_file}")
