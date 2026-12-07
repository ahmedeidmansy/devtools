/* Thin wrapper around Capstone (BSD-3-Clause). Written for devtools; MIT. */
#include <capstone/capstone.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* arch ids: 0 x86-16, 1 x86-32, 2 x86-64, 3 arm, 4 thumb, 5 arm64, 6 mips32 (big), 7 mips32 (little), 8 riscv32, 9 riscv64
   Returns a malloc'd text block: one line per instruction, fields separated by tab:
   address(hex) size bytes(hex) mnemonic operands.  *err is a Capstone error code (0 = ok). Caller frees with free(). */
char *dis(int arch, int att, const unsigned char *code, int len, unsigned int addr_lo, unsigned int addr_hi, int max_insn, int *count, int *err) {
  cs_arch a; cs_mode m;
  switch (arch) {
    case 0: a = CS_ARCH_X86; m = CS_MODE_16; break;
    case 1: a = CS_ARCH_X86; m = CS_MODE_32; break;
    case 2: a = CS_ARCH_X86; m = CS_MODE_64; break;
    case 3: a = CS_ARCH_ARM; m = CS_MODE_ARM; break;
    case 4: a = CS_ARCH_ARM; m = CS_MODE_THUMB; break;
    case 5: a = CS_ARCH_ARM64; m = CS_MODE_ARM; break;
    case 6: a = CS_ARCH_MIPS; m = (cs_mode)(CS_MODE_MIPS32 | CS_MODE_BIG_ENDIAN); break;
    case 7: a = CS_ARCH_MIPS; m = (cs_mode)(CS_MODE_MIPS32 | CS_MODE_LITTLE_ENDIAN); break;
    case 8: a = CS_ARCH_RISCV; m = CS_MODE_RISCV32; break;
    case 9: a = CS_ARCH_RISCV; m = CS_MODE_RISCV64; break;
    default: *err = CS_ERR_ARCH; *count = 0; return NULL;
  }
  csh h; cs_insn *insn = NULL;
  *count = 0;
  *err = cs_open(a, m, &h);
  if (*err != CS_ERR_OK) return NULL;
  if (a == CS_ARCH_X86 && att) cs_option(h, CS_OPT_SYNTAX, CS_OPT_SYNTAX_ATT);
  unsigned long long addr = ((unsigned long long)addr_hi << 32) | addr_lo;
  size_t n = cs_disasm(h, code, (size_t)len, addr, (size_t)max_insn, &insn);
  if (n == 0) { *err = cs_errno(h); cs_close(&h); return NULL; }
  size_t cap = 64, used = 0; char *out = (char *)malloc(cap);
  for (size_t i = 0; i < n; i++) {
    char line[512], hex[80]; hex[0] = 0;
    for (int k = 0; k < insn[i].size && k < 24; k++) sprintf(hex + k * 2, "%02x", insn[i].bytes[k]);
    int l = snprintf(line, sizeof line, "%llx\t%u\t%s\t%s\t%s\n", (unsigned long long)insn[i].address, (unsigned)insn[i].size, hex, insn[i].mnemonic, insn[i].op_str);
    if (used + l + 1 > cap) { while (used + l + 1 > cap) cap *= 2; out = (char *)realloc(out, cap); }
    memcpy(out + used, line, l); used += l;
  }
  out[used] = 0;
  *count = (int)n; *err = CS_ERR_OK;
  cs_free(insn, n); cs_close(&h);
  return out;
}
const char *dis_version(void) { return "5.0.5"; }
