import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';

describe('AuthService', () => {
  let service: AuthService;
  let usersService: jest.Mocked<UsersService>;
  let jwtService: jest.Mocked<JwtService>;

  const mockUser = {
    id: 'user-1',
    email: 'test@taskflow.dev',
    name: 'Test User',
    password: 'hashed-password',
    hashedRefreshToken: null as string | null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: {
            findByEmail: jest.fn(),
            findById: jest.fn(),
            findByIdRaw: jest.fn(),
            create: jest.fn(),
            updateRefreshToken: jest.fn(),
          },
        },
        {
          provide: JwtService,
          useValue: {
            signAsync: jest.fn(),
            verifyAsync: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              const map: Record<string, string> = {
                JWT_SECRET: 'test-access-secret',
                JWT_REFRESH_SECRET: 'test-refresh-secret',
                JWT_ACCESS_EXPIRES_IN: '15m',
                JWT_REFRESH_EXPIRES_IN: '7d',
              };
              return map[key];
            }),
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    usersService = module.get(UsersService);
    jwtService = module.get(JwtService);
  });

  it('should register a new user and store hashed refresh token', async () => {
    usersService.findByEmail.mockResolvedValue(null);
    usersService.create.mockResolvedValue(mockUser);
    jwtService.signAsync
      .mockResolvedValueOnce('access-tok')
      .mockResolvedValueOnce('refresh-tok');

    const result = await service.register({
      email: 'test@taskflow.dev',
      password: 'password123',
      name: 'Test User',
    });

    expect(result.user.email).toBe('test@taskflow.dev');
    expect(result.accessToken).toBe('access-tok');
    expect(result.refreshToken).toBe('refresh-tok');
    expect(usersService.updateRefreshToken).toHaveBeenCalledWith(
      'user-1',
      crypto.createHash('sha256').update('refresh-tok').digest('hex'),
    );
  });

  it('should throw ConflictException when registering existing email', async () => {
    usersService.findByEmail.mockResolvedValue(mockUser);

    await expect(
      service.register({
        email: 'test@taskflow.dev',
        password: 'password123',
        name: 'Test User',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('should throw UnauthorizedException on invalid password', async () => {
    const hashed = await bcrypt.hash('correct-pass', 10);
    usersService.findByEmail.mockResolvedValue({ ...mockUser, password: hashed });

    await expect(
      service.login({ email: 'test@taskflow.dev', password: 'wrong-pass' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should rotate refresh token when valid refresh token is provided', async () => {
    const oldRefresh = 'valid-old-refresh';
    const oldHash = crypto.createHash('sha256').update(oldRefresh).digest('hex');

    jwtService.verifyAsync.mockResolvedValue({
      sub: 'user-1',
      email: mockUser.email,
      name: mockUser.name,
    });
    usersService.findByIdRaw.mockResolvedValue({
      ...mockUser,
      hashedRefreshToken: oldHash,
    });
    jwtService.signAsync
      .mockResolvedValueOnce('new-access')
      .mockResolvedValueOnce('new-refresh');

    const result = await service.refreshTokens(oldRefresh);

    expect(result.accessToken).toBe('new-access');
    expect(result.refreshToken).toBe('new-refresh');
    expect(usersService.updateRefreshToken).toHaveBeenCalledWith(
      'user-1',
      crypto.createHash('sha256').update('new-refresh').digest('hex'),
    );
  });

  it('should revoke session and throw UnauthorizedException on refresh token reuse', async () => {
    const storedHash = crypto
      .createHash('sha256')
      .update('latest-refresh-token')
      .digest('hex');

    jwtService.verifyAsync.mockResolvedValue({
      sub: 'user-1',
      email: mockUser.email,
      name: mockUser.name,
    });
    usersService.findByIdRaw.mockResolvedValue({
      ...mockUser,
      hashedRefreshToken: storedHash,
    });

    await expect(service.refreshTokens('stolen-old-token')).rejects.toThrow(
      UnauthorizedException,
    );
    expect(usersService.updateRefreshToken).toHaveBeenCalledWith('user-1', null);
  });

  it('should clear hashedRefreshToken on logout', async () => {
    await service.logout('user-1');
    expect(usersService.updateRefreshToken).toHaveBeenCalledWith('user-1', null);
  });
});
