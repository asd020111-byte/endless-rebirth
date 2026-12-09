import unittest, importlib.util, pathlib
from PIL import Image
spec=importlib.util.spec_from_file_location('gpt_art',pathlib.Path(__file__).with_name('gpt-art.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class TestCut(unittest.TestCase):
 def test_key(self):
  im=Image.new('RGB',(5,5),(0,255,0));im.putpixel((2,2),(255,0,0));out=m.cut(im,[0,0,5,5],[0,255,0]);self.assertEqual(out.getbbox(),(2,2,3,3))
 def test_opaque(self):
  with self.assertRaises(ValueError):m.cut(Image.new('RGB',(5,5)),[0,0,5,5])
 def test_bounds(self):
  with self.assertRaises(ValueError):m.cut(Image.new('RGB',(5,5)),[0,0,6,5])
if __name__=='__main__':unittest.main()
