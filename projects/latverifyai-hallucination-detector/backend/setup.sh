#!/bin/bash
echo "============================================================"
echo "LLM Hallucination Detector - Setup"
echo "============================================================"

echo ""
echo "[1/2] Creating virtual environment..."
python -m venv venv
echo "✓ Virtual environment created"

echo ""
echo "[2/2] Installing requirements..."
source venv/bin/activate
pip install -r requirements.txt
echo "✓ Requirements installed"

echo ""
echo "============================================================"
echo "Setup Complete!"
echo "============================================================"
echo ""
echo "To activate the environment, run:"
echo "  source venv/bin/activate"
echo ""
echo "To deactivate, run:"
echo "  deactivate"
echo "============================================================"
exit 0
