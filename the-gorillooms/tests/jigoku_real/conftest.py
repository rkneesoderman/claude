import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SCRIPTS = os.path.join(ROOT, "Scripts")
sys.path.insert(0, SCRIPTS)
RAW = os.path.join(SCRIPTS, "jigoku_real_raw")
